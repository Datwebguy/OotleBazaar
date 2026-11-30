//! Ootle Bazaar `JobAgreement` template.
//!
//! One component instance is one funded service agreement between a buyer and a provider.
//! The component is created and funded in a single transaction. From then on it enforces:
//!
//! * who may act (buyer, provider) and when (epoch deadlines),
//! * where the funds may go (fixed at creation: provider on approval/timeout, buyer on refund),
//! * that every outcome is terminal and can happen once.
//!
//! Time is measured in **epochs** read from `Consensus::current_epoch()`. An epoch has no fixed
//! real-time length; converting days/hours into epoch counts is the caller's job and the counts
//! are fixed in the agreement at creation. Nothing here executes itself: every transition is a
//! transaction submitted by the permitted party.
//!
//! Boundary rule (strict and disjoint): a party may act while `epoch <= deadline`; the
//! counterparty's claim opens only when `epoch > deadline`.

use tari_template_lib::prelude::*;

#[template]
mod job_agreement {
    use tari_template_lib::types::Hash32;

    use super::*;

    /// Maximum revision requests per agreement. Fixed by the contract.
    const MAX_REVISIONS: u32 = 1;

    pub struct JobAgreement {
        state: JobState,
        buyer_pk: RistrettoPublicKeyBytes,
        provider_pk: RistrettoPublicKeyBytes,
        buyer_account: ComponentAddress,
        provider_account: ComponentAddress,
        asset: ResourceAddress,
        amount: Amount,
        service_spec_hash: Hash32,
        agreement_hash: Hash32,
        vault: Vault,
        funded_epoch: u64,
        review_window_epochs: u64,
        revision_window_epochs: u64,
        delivery_deadline: u64,
        review_deadline: u64,
        revision_deadline: u64,
        revisions_used: u32,
        delivery_number: u32,
        latest_delivery_hash: Hash32,
        revision_reason_hash: Hash32,
    }

    impl JobAgreement {
        /// Creates and funds the agreement. The transaction signer is the buyer.
        ///
        /// `payment` must be exactly `amount` of `asset`. Windows are epoch counts and must be > 0.
        /// `funded_epoch` is read from the engine, never supplied by the caller.
        #[allow(clippy::too_many_arguments)]
        pub fn new(
            buyer_account: ComponentAddress,
            provider_account: ComponentAddress,
            provider_pk: RistrettoPublicKeyBytes,
            asset: ResourceAddress,
            amount: Amount,
            service_spec_hash: Hash32,
            agreement_hash: Hash32,
            delivery_window_epochs: u64,
            review_window_epochs: u64,
            revision_window_epochs: u64,
            payment: Bucket,
        ) -> Component<Self> {
            assert!(amount.is_positive(), "Amount must be positive");
            assert!(payment.resource_address() == asset, "Wrong payment asset");
            assert!(payment.amount() == amount, "Wrong payment amount");
            assert!(delivery_window_epochs > 0, "Delivery window must be greater than zero");
            assert!(review_window_epochs > 0, "Review window must be greater than zero");
            assert!(revision_window_epochs > 0, "Revision window must be greater than zero");

            let buyer_pk = CallerContext::transaction_signer_public_key();
            assert!(buyer_pk != provider_pk, "Buyer and provider must be different identities");

            let funded_epoch = Consensus::current_epoch();
            let delivery_deadline = funded_epoch
                .checked_add(delivery_window_epochs)
                .expect("Delivery deadline overflow");

            emit_event(
                "AgreementFunded",
                metadata![
                    "agreement_hash" => agreement_hash.to_string(),
                    "service_spec_hash" => service_spec_hash.to_string(),
                    "amount" => amount,
                    "funded_epoch" => funded_epoch,
                    "delivery_deadline" => delivery_deadline,
                ],
            );

            // No owner, rules never updatable: the access rules below are the only authority.
            let access_rules = ComponentAccessRules::new()
                .method("submit_delivery", rule![public_key(provider_pk)])
                .method("request_revision", rule![public_key(buyer_pk)])
                .method("approve", rule![public_key(buyer_pk)])
                .method("claim_review_timeout", rule![public_key(provider_pk)])
                .method("claim_refund", rule![public_key(buyer_pk)])
                .method("status", rule![allow_all])
                .method("delivery_deadline", rule![allow_all])
                .method("review_deadline", rule![allow_all])
                .method("revision_deadline", rule![allow_all])
                .method("delivery_number", rule![allow_all])
                .method("revisions_used", rule![allow_all])
                .method("vault_balance", rule![allow_all])
                .default(rule![deny_all]);

            Component::new(Self {
                state: JobState::Funded,
                buyer_pk,
                provider_pk,
                buyer_account,
                provider_account,
                asset,
                amount,
                service_spec_hash,
                agreement_hash,
                vault: Vault::from_bucket(payment),
                funded_epoch,
                review_window_epochs,
                revision_window_epochs,
                delivery_deadline,
                review_deadline: 0,
                revision_deadline: 0,
                revisions_used: 0,
                delivery_number: 0,
                latest_delivery_hash: Hash32::zero(),
                revision_reason_hash: Hash32::zero(),
            })
            .with_owner_rule(OwnerRule::None)
            .with_access_rules(access_rules)
            .create()
        }

        /// Provider records a delivery commitment (initial or revised).
        ///
        /// Initial: state `Funded`, allowed while `epoch <= delivery_deadline`.
        /// Revised: state `RevisionRequested`, allowed while `epoch <= revision_deadline`.
        /// Either way the buyer gets a fresh review window.
        pub fn submit_delivery(&mut self, delivery_hash: Hash32) {
            self.assert_signer(&self.provider_pk.clone(), "Only the provider can submit a delivery");
            let epoch = Consensus::current_epoch();
            match self.state {
                JobState::Funded => {
                    assert!(epoch <= self.delivery_deadline, "Delivery deadline has passed");
                },
                JobState::RevisionRequested => {
                    assert!(epoch <= self.revision_deadline, "Revision deadline has passed");
                },
                _ => panic!("Delivery not allowed in the current state"),
            }

            self.delivery_number += 1;
            self.latest_delivery_hash = delivery_hash;
            self.review_deadline = epoch
                .checked_add(self.review_window_epochs)
                .expect("Review deadline overflow");
            self.state = JobState::Delivered;

            emit_event(
                "DeliverySubmitted",
                metadata![
                    "agreement_hash" => self.agreement_hash.to_string(),
                    "delivery_number" => self.delivery_number,
                    "delivery_hash" => delivery_hash.to_string(),
                    "submitted_epoch" => epoch,
                    "review_deadline" => self.review_deadline,
                ],
            );
        }

        /// Buyer uses the single permitted revision. Allowed while `epoch <= review_deadline`.
        /// Starts the revision redelivery deadline from the epoch this transaction executes in.
        pub fn request_revision(&mut self, reason_hash: Hash32) {
            self.assert_signer(&self.buyer_pk.clone(), "Only the buyer can request a revision");
            assert!(self.state == JobState::Delivered, "No delivery is awaiting review");
            let epoch = Consensus::current_epoch();
            assert!(epoch <= self.review_deadline, "Review period has ended");
            assert!(self.revisions_used < MAX_REVISIONS, "No revisions remaining");

            self.revisions_used += 1;
            self.revision_reason_hash = reason_hash;
            self.revision_deadline = epoch
                .checked_add(self.revision_window_epochs)
                .expect("Revision deadline overflow");
            self.state = JobState::RevisionRequested;

            emit_event(
                "RevisionRequested",
                metadata![
                    "agreement_hash" => self.agreement_hash.to_string(),
                    "delivery_number" => self.delivery_number,
                    "reason_hash" => reason_hash.to_string(),
                    "requested_epoch" => epoch,
                    "revision_deadline" => self.revision_deadline,
                ],
            );
        }

        /// Buyer approves the latest delivery and releases funds to the provider.
        /// `delivery_number` must equal the latest delivery so a stale delivery cannot be approved.
        pub fn approve(&mut self, delivery_number: u32) {
            self.assert_signer(&self.buyer_pk.clone(), "Only the buyer can approve");
            assert!(self.state == JobState::Delivered, "No delivery is awaiting review");
            let epoch = Consensus::current_epoch();
            assert!(epoch <= self.review_deadline, "Review period has ended");
            assert!(delivery_number == self.delivery_number, "Not the latest delivery");

            self.state = JobState::Released;
            self.pay_out(self.provider_account);

            emit_event(
                "AgreementReleased",
                metadata![
                    "agreement_hash" => self.agreement_hash.to_string(),
                    "delivery_number" => self.delivery_number,
                    "delivery_hash" => self.latest_delivery_hash.to_string(),
                    "settled_epoch" => epoch,
                ],
            );
        }

        /// Provider claims settlement after the buyer's review window expired without action.
        /// Only available when `epoch > review_deadline`. Recorded as `TimeoutSettled`, not approval.
        pub fn claim_review_timeout(&mut self) {
            self.assert_signer(&self.provider_pk.clone(), "Only the provider can claim a review timeout");
            assert!(self.state == JobState::Delivered, "No delivery is awaiting review");
            let epoch = Consensus::current_epoch();
            assert!(epoch > self.review_deadline, "Review period has not ended");

            self.state = JobState::TimeoutSettled;
            self.pay_out(self.provider_account);

            emit_event(
                "ReviewTimeoutSettled",
                metadata![
                    "agreement_hash" => self.agreement_hash.to_string(),
                    "delivery_number" => self.delivery_number,
                    "delivery_hash" => self.latest_delivery_hash.to_string(),
                    "settled_epoch" => epoch,
                ],
            );
        }

        /// Buyer claims a refund when the provider missed a delivery deadline.
        ///
        /// From `Funded`: only when `epoch > delivery_deadline`.
        /// From `RevisionRequested`: only when `epoch > revision_deadline`.
        pub fn claim_refund(&mut self) {
            self.assert_signer(&self.buyer_pk.clone(), "Only the buyer can claim a refund");
            let epoch = Consensus::current_epoch();
            match self.state {
                JobState::Funded => {
                    assert!(epoch > self.delivery_deadline, "Delivery deadline has not passed");
                },
                JobState::RevisionRequested => {
                    assert!(epoch > self.revision_deadline, "Revision deadline has not passed");
                },
                _ => panic!("Refund not available in the current state"),
            }

            self.state = JobState::Refunded;
            self.pay_out(self.buyer_account);

            emit_event(
                "AgreementRefunded",
                metadata![
                    "agreement_hash" => self.agreement_hash.to_string(),
                    "settled_epoch" => epoch,
                ],
            );
        }

        // ---- read-only views ----

        pub fn status(&self) -> String {
            match self.state {
                JobState::Funded => "Funded",
                JobState::Delivered => "Delivered",
                JobState::RevisionRequested => "RevisionRequested",
                JobState::Released => "Released",
                JobState::TimeoutSettled => "TimeoutSettled",
                JobState::Refunded => "Refunded",
            }
            .to_string()
        }

        pub fn delivery_deadline(&self) -> u64 {
            self.delivery_deadline
        }

        pub fn review_deadline(&self) -> u64 {
            self.review_deadline
        }

        pub fn revision_deadline(&self) -> u64 {
            self.revision_deadline
        }

        pub fn delivery_number(&self) -> u32 {
            self.delivery_number
        }

        pub fn revisions_used(&self) -> u32 {
            self.revisions_used
        }

        pub fn vault_balance(&self) -> Amount {
            self.vault.balance()
        }

        // ---- internals ----

        fn assert_signer(&self, expected: &RistrettoPublicKeyBytes, message: &str) {
            assert!(CallerContext::transaction_signer_public_key() == *expected, "{}", message);
        }

        /// Moves the entire vault to `to`. State must already be terminal so a re-entrant call is rejected.
        fn pay_out(&mut self, to: ComponentAddress) {
            let funds = self.vault.withdraw_all();
            assert!(funds.amount() == self.amount, "Vault balance mismatch");
            assert!(funds.resource_address() == self.asset, "Vault asset mismatch");
            ComponentManager::get(to).invoke("deposit", args![funds]);
        }
    }

    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub enum JobState {
        Funded,
        Delivered,
        RevisionRequested,
        Released,
        TimeoutSettled,
        Refunded,
    }
}
