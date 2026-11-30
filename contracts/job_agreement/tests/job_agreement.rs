//! Engine tests for the JobAgreement template.
//!
//! These run the compiled WASM template on the real Ootle engine through
//! `tari_template_test_tooling` (local, in-memory engine; NOT a live network). The current epoch
//! is overridden with `set_virtual_substate` so every deadline boundary is exercised exactly.
//!
//! Epoch layout used throughout (small numbers on purpose; production values are derived from the
//! per-network epoch configuration and are committed in the agreement hash):
//!   funded at epoch 100, delivery window 10  -> delivery_deadline  = 110
//!   review window 3                          -> review_deadline    = delivery epoch + 3
//!   revision window 5                        -> revision_deadline  = request epoch + 5

use tari_engine_types::virtual_substate::{VirtualSubstate, VirtualSubstateId};
use tari_ootle_transaction::{args, builder::named_args::NamedArg};
use tari_template_test_tooling::byte_type::ToByteType;

type Pk = tari_template_lib::prelude::RistrettoPublicKeyBytes;
use tari_template_lib::{
    prelude::TARI_TOKEN,
    types::{Amount, ComponentAddress, Hash32, ResourceAddress, TemplateAddress},
};
use tari_template_test_tooling::TemplateTest;

const FUND_EPOCH: u64 = 100;
const DELIVERY_WINDOW: u64 = 10;
const REVIEW_WINDOW: u64 = 3;
const REVISION_WINDOW: u64 = 5;
const DELIVERY_DEADLINE: u64 = FUND_EPOCH + DELIVERY_WINDOW; // 110
const PRICE: u64 = 1_000;

struct Party {
    account: ComponentAddress,
    key: tari_template_test_tooling::crypto::RistrettoSecretKey,
    pk: Pk,
}

struct Fx {
    test: TemplateTest,
    template: TemplateAddress,
    buyer: Party,
    provider: Party,
    outsider: Party,
    contract: ComponentAddress,
    buyer_start: Amount,
    provider_start: Amount,
}

fn h(n: u8) -> Hash32 {
    Hash32::from([n; 32])
}

fn party(test: &mut TemplateTest) -> Party {
    let (account, _proof, key, pk) = test.create_funded_account_with_keypair();
    Party {
        account,
        key,
        pk: pk.to_byte_type(),
    }
}

fn balance(test: &TemplateTest, account: ComponentAddress) -> Amount {
    test.read_only_state_store()
        .get_vaults_for_account(account)
        .unwrap()[&TARI_TOKEN]
        .balance()
}

fn set_epoch(test: &mut TemplateTest, epoch: u64) {
    test.set_virtual_substate(VirtualSubstateId::CurrentEpoch, VirtualSubstate::CurrentEpoch(epoch));
}

fn fund_tx(
    test: &TemplateTest,
    template: TemplateAddress,
    buyer: &Party,
    provider_account: ComponentAddress,
    declared_asset: ResourceAddress,
    declared_amount: u64,
    paid: u64,
    windows: (u64, u64, u64),
    provider_pk: Pk,
) -> tari_ootle_transaction::Transaction {
    test.transaction()
        .call_method(buyer.account, "withdraw", args![TARI_TOKEN, paid])
        .put_last_instruction_output_on_workspace("pay")
        .call_function(template, "new", args![
            buyer.account,
            provider_account,
            provider_pk,
            declared_asset,
            Amount::from(declared_amount),
            h(1),
            h(2),
            windows.0,
            windows.1,
            windows.2,
            Workspace("pay")
        ])
        .build_and_seal(&buyer.key)
}

fn new_fixture() -> Fx {
    let mut test = TemplateTest::my_crate();
    let template = test.get_template_address("JobAgreement");
    let buyer = party(&mut test);
    let provider = party(&mut test);
    let outsider = party(&mut test);
    let buyer_start = balance(&test, buyer.account);
    let provider_start = balance(&test, provider.account);
    set_epoch(&mut test, FUND_EPOCH);
    let tx = fund_tx(
        &test,
        template,
        &buyer,
        provider.account,
        TARI_TOKEN,
        PRICE,
        PRICE,
        (DELIVERY_WINDOW, REVIEW_WINDOW, REVISION_WINDOW),
        provider.pk,
    );
    test.execute_expect_success(tx, vec![]);
    let contract = test
        .read_only_state_store()
        .get_components_by_template_address(template)
        .unwrap()
        .remove(0)
        .0;
    Fx {
        test,
        template,
        buyer,
        provider,
        outsider,
        contract,
        buyer_start,
        provider_start,
    }
}

impl Fx {
    /// A funding attempt that must be rejected; returns the engine's reject reason text.
    fn fund_err(
        &mut self,
        declared_asset: ResourceAddress,
        declared_amount: u64,
        paid: u64,
        windows: (u64, u64, u64),
        provider_pk: Pk,
    ) -> String {
        let tx = fund_tx(
            &self.test,
            self.template,
            &self.buyer,
            self.provider.account,
            declared_asset,
            declared_amount,
            paid,
            windows,
            provider_pk,
        );
        format!("{}", self.test.execute_expect_failure(tx, vec![]))
    }

    fn call_ok(&mut self, who: &str, method: &str, a: Vec<NamedArg>) {
        let tx = self
            .test
            .transaction()
            .call_method(self.contract, method, a)
            .build_and_seal(&self.key(who));
        self.test.execute_expect_success(tx, vec![]);
    }

    /// Returns the engine's reject reason text for a call that must fail.
    fn call_err(&mut self, who: &str, method: &str, a: Vec<NamedArg>) -> String {
        let tx = self
            .test
            .transaction()
            .call_method(self.contract, method, a)
            .build_and_seal(&self.key(who));
        let before = self.snapshot();
        let reason = self.test.execute_expect_failure(tx, vec![]);
        // a rejected transaction must not change anything
        assert_eq!(before, self.snapshot(), "failed call {method} by {who} changed state");
        if std::env::var("SHOW_REASONS").is_ok() {
            eprintln!("REJECT {who}.{method}: {reason}");
        }
        format!("{reason}")
    }

    fn key(&self, who: &str) -> tari_template_test_tooling::crypto::RistrettoSecretKey {
        match who {
            "buyer" => self.buyer.key.clone(),
            "provider" => self.provider.key.clone(),
            "outsider" => self.outsider.key.clone(),
            _ => panic!("unknown party {who}"),
        }
    }

    fn at(&mut self, epoch: u64) -> &mut Self {
        set_epoch(&mut self.test, epoch);
        self
    }

    fn status(&mut self) -> String {
        let contract = self.contract;
        self.test.call_method::<String>(contract, "status", args![], vec![])
    }

    fn vault(&self) -> Amount {
        self.test
            .read_only_state_store()
            .get_vaults_for_component(self.contract)
            .unwrap()
            .values()
            .next()
            .expect("vault")
            .balance()
    }

    fn snapshot(&mut self) -> (String, Amount, Amount, Amount) {
        (
            self.status(),
            self.vault(),
            balance(&self.test, self.buyer.account),
            balance(&self.test, self.provider.account),
        )
    }

    /// Money is conserved: whatever happened, buyer + provider + vault equals what existed at the start.
    fn assert_conserved(&self) {
        let total = balance(&self.test, self.buyer.account) + balance(&self.test, self.provider.account) + self.vault();
        assert_eq!(total, self.buyer_start + self.provider_start, "funds not conserved");
    }

    fn view_u64(&self, field: &str) -> u64 {
        // component state field order: see contracts/job_agreement/src/lib.rs `JobAgreement` struct
        let idx = match field {
            "delivery_deadline" => 13,
            "review_deadline" => 14,
            "revision_deadline" => 15,
            _ => panic!("unknown field"),
        };
        self.test.extract_component_value::<u64>(self.contract, &format!("$.{idx}"))
    }
}

// -------------------------------------------------------------------------------------------------
// Creation and funding
// -------------------------------------------------------------------------------------------------

#[test]
fn funding_creates_a_funded_agreement_holding_exactly_the_price() {
    let mut fx = new_fixture();
    assert_eq!(fx.status(), "Funded");
    assert_eq!(fx.vault(), Amount::from(PRICE));
    assert_eq!(balance(&fx.test, fx.buyer.account), fx.buyer_start - Amount::from(PRICE));
    assert_eq!(fx.view_u64("delivery_deadline"), DELIVERY_DEADLINE);
    fx.assert_conserved();
}

#[test]
fn funding_rejects_wrong_amount_wrong_asset_and_zero_windows_and_same_party() {
    let mut fx = new_fixture();
    let pk = fx.provider.pk;
    let w = (DELIVERY_WINDOW, REVIEW_WINDOW, REVISION_WINDOW);

    // paid less than declared
    let e = fx.fund_err(TARI_TOKEN, PRICE, PRICE - 1, w, pk);
    assert!(e.contains("Wrong payment amount"), "{e}");
    // paid more than declared
    let e = fx.fund_err(TARI_TOKEN, PRICE, PRICE + 1, w, pk);
    assert!(e.contains("Wrong payment amount"), "{e}");
    // zero amount
    let e = fx.fund_err(TARI_TOKEN, 0, 1, w, pk);
    assert!(e.contains("Amount must be positive"), "{e}");
    // declared asset differs from the asset actually paid
    let other = tari_template_lib::prelude::PUBLIC_IDENTITY_RESOURCE_ADDRESS;
    let e = fx.fund_err(other, PRICE, PRICE, w, pk);
    assert!(e.contains("Wrong payment asset"), "{e}");
    // zero windows
    for bad in [(0, 3, 5), (10, 0, 5), (10, 3, 0)] {
        let e = fx.fund_err(TARI_TOKEN, PRICE, PRICE, bad, pk);
        assert!(e.contains("must be greater than zero"), "{e}");
    }
    // buyer and provider must differ
    let buyer_pk = fx.buyer.pk;
    let e = fx.fund_err(TARI_TOKEN, PRICE, PRICE, w, buyer_pk);
    assert!(e.contains("must be different identities"), "{e}");
    fx.assert_conserved();
}

// -------------------------------------------------------------------------------------------------
// Happy path and initial delivery boundary
// -------------------------------------------------------------------------------------------------

#[test]
fn happy_path_delivery_then_buyer_approval_releases_to_provider() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    assert_eq!(fx.status(), "Delivered");
    assert_eq!(fx.view_u64("review_deadline"), 105 + REVIEW_WINDOW);
    fx.at(106).call_ok("buyer", "approve", args![1u32]);
    assert_eq!(fx.status(), "Released");
    assert_eq!(fx.vault(), Amount::zero());
    assert_eq!(balance(&fx.test, fx.provider.account), fx.provider_start + Amount::from(PRICE));
    assert_eq!(balance(&fx.test, fx.buyer.account), fx.buyer_start - Amount::from(PRICE));
    fx.assert_conserved();
}

#[test]
fn initial_delivery_at_the_deadline_epoch_is_accepted() {
    let mut fx = new_fixture();
    fx.at(DELIVERY_DEADLINE).call_ok("provider", "submit_delivery", args![h(9)]);
    assert_eq!(fx.status(), "Delivered");
}

#[test]
fn refund_is_not_available_at_the_delivery_deadline_epoch_but_is_one_epoch_later() {
    let mut fx = new_fixture();
    let msg = fx.at(DELIVERY_DEADLINE).call_err("buyer", "claim_refund", args![]);
    assert!(msg.contains("Delivery deadline has not passed"), "{msg}");
    fx.at(DELIVERY_DEADLINE + 1).call_ok("buyer", "claim_refund", args![]);
    assert_eq!(fx.status(), "Refunded");
    assert_eq!(fx.vault(), Amount::zero());
    assert_eq!(balance(&fx.test, fx.buyer.account), fx.buyer_start);
    fx.assert_conserved();
}

#[test]
fn late_initial_delivery_is_rejected_and_buyer_can_refund() {
    let mut fx = new_fixture();
    let msg = fx.at(DELIVERY_DEADLINE + 1).call_err("provider", "submit_delivery", args![h(9)]);
    assert!(msg.contains("Delivery deadline has passed"), "{msg}");
    assert_eq!(fx.status(), "Funded");
    fx.call_ok("buyer", "claim_refund", args![]);
    assert_eq!(fx.status(), "Refunded");
    fx.assert_conserved();
}

#[test]
fn refund_is_not_available_after_a_delivery_was_submitted() {
    let mut fx = new_fixture();
    fx.at(DELIVERY_DEADLINE).call_ok("provider", "submit_delivery", args![h(9)]);
    // well past the delivery deadline, but a delivery exists, so the buyer cannot refund
    let msg = fx.at(DELIVERY_DEADLINE + 1).call_err("buyer", "claim_refund", args![]);
    assert!(msg.contains("Refund not available"), "{msg}");
}

// -------------------------------------------------------------------------------------------------
// Review window boundary and timeout settlement
// -------------------------------------------------------------------------------------------------

#[test]
fn buyer_can_approve_at_the_review_deadline_epoch_and_timeout_claim_is_not_yet_open() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let review_deadline = 105 + REVIEW_WINDOW; // 108
    // provider's timeout claim is NOT available at the deadline epoch
    let msg = fx.at(review_deadline).call_err("provider", "claim_review_timeout", args![]);
    assert!(msg.contains("Review period has not ended"), "{msg}");
    // buyer can still approve exactly at the deadline epoch
    fx.at(review_deadline).call_ok("buyer", "approve", args![1u32]);
    assert_eq!(fx.status(), "Released");
    fx.assert_conserved();
}

#[test]
fn timeout_claim_opens_one_epoch_after_the_review_deadline_and_buyer_can_no_longer_approve() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let after = 105 + REVIEW_WINDOW + 1; // 109
    // buyer's approval window is closed
    let msg = fx.at(after).call_err("buyer", "approve", args![1u32]);
    assert!(msg.contains("Review period has ended"), "{msg}");
    // and so is the revision request
    let msg = fx.call_err("buyer", "request_revision", args![h(5)]);
    assert!(msg.contains("Review period has ended"), "{msg}");
    // provider claims; recorded as timeout, not approval
    fx.call_ok("provider", "claim_review_timeout", args![]);
    assert_eq!(fx.status(), "TimeoutSettled");
    assert_ne!(fx.status(), "Released");
    assert_eq!(balance(&fx.test, fx.provider.account), fx.provider_start + Amount::from(PRICE));
    assert_eq!(fx.vault(), Amount::zero());
    fx.assert_conserved();
}

// -------------------------------------------------------------------------------------------------
// Revision flow
// -------------------------------------------------------------------------------------------------

#[test]
fn revision_request_at_the_review_deadline_epoch_is_accepted_and_deadline_starts_from_request_epoch() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let review_deadline = 105 + REVIEW_WINDOW; // 108
    fx.at(review_deadline).call_ok("buyer", "request_revision", args![h(5)]);
    assert_eq!(fx.status(), "RevisionRequested");
    // revision deadline counts from the epoch the request executed in, not from the delivery
    assert_eq!(fx.view_u64("revision_deadline"), review_deadline + REVISION_WINDOW); // 113
    let used: u32 = fx.test.extract_component_value(fx.contract, "$.16");
    assert_eq!(used, 1);
}

#[test]
fn revision_request_one_epoch_after_the_review_deadline_is_rejected() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let msg = fx.at(105 + REVIEW_WINDOW + 1).call_err("buyer", "request_revision", args![h(5)]);
    assert!(msg.contains("Review period has ended"), "{msg}");
}

#[test]
fn revised_delivery_at_the_revision_deadline_epoch_is_accepted_with_a_fresh_review_window() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    let revision_deadline = 106 + REVISION_WINDOW; // 111
    fx.at(revision_deadline).call_ok("provider", "submit_delivery", args![h(10)]);
    assert_eq!(fx.status(), "Delivered");
    assert_eq!(fx.view_u64("review_deadline"), revision_deadline + REVIEW_WINDOW); // fresh window
    let n: u32 = fx.test.extract_component_value(fx.contract, "$.17");
    assert_eq!(n, 2);
}

#[test]
fn approving_the_stale_first_delivery_is_rejected_and_the_latest_is_accepted() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    fx.at(108).call_ok("provider", "submit_delivery", args![h(10)]);
    let msg = fx.call_err("buyer", "approve", args![1u32]);
    assert!(msg.contains("Not the latest delivery"), "{msg}");
    fx.call_ok("buyer", "approve", args![2u32]);
    assert_eq!(fx.status(), "Released");
    fx.assert_conserved();
}

#[test]
fn a_second_revision_request_is_rejected_after_the_single_revision_was_used() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    fx.at(107).call_ok("provider", "submit_delivery", args![h(10)]);
    let msg = fx.at(108).call_err("buyer", "request_revision", args![h(6)]);
    assert!(msg.contains("No revisions remaining"), "{msg}");
    assert_eq!(fx.status(), "Delivered");
}

#[test]
fn a_duplicate_revision_request_while_one_is_pending_is_rejected() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    let msg = fx.at(106).call_err("buyer", "request_revision", args![h(5)]);
    assert!(msg.contains("No delivery is awaiting review"), "{msg}");
    let used: u32 = fx.test.extract_component_value(fx.contract, "$.16");
    assert_eq!(used, 1);
}

#[test]
fn revised_delivery_one_epoch_after_the_revision_deadline_is_rejected() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    let msg = fx.at(106 + REVISION_WINDOW + 1).call_err("provider", "submit_delivery", args![h(10)]);
    assert!(msg.contains("Revision deadline has passed"), "{msg}");
    assert_eq!(fx.status(), "RevisionRequested");
}

#[test]
fn missed_revision_deadline_refund_boundary() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    let revision_deadline = 106 + REVISION_WINDOW; // 111
    // at the deadline epoch the provider may still redeliver, so the refund is NOT open
    let msg = fx.at(revision_deadline).call_err("buyer", "claim_refund", args![]);
    assert!(msg.contains("Revision deadline has not passed"), "{msg}");
    // one epoch later it is
    fx.at(revision_deadline + 1).call_ok("buyer", "claim_refund", args![]);
    assert_eq!(fx.status(), "Refunded");
    assert_eq!(balance(&fx.test, fx.buyer.account), fx.buyer_start);
    fx.assert_conserved();
}

#[test]
fn provider_timeout_claim_is_rejected_while_a_revision_is_pending_even_after_the_original_review_deadline() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let original_review_deadline = 105 + REVIEW_WINDOW; // 108
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    for epoch in [106, original_review_deadline, original_review_deadline + 1, original_review_deadline + 3] {
        let msg = fx.at(epoch).call_err("provider", "claim_review_timeout", args![]);
        assert!(msg.contains("No delivery is awaiting review"), "epoch {epoch}: {msg}");
    }
    assert_eq!(fx.status(), "RevisionRequested");
    assert_eq!(fx.vault(), Amount::from(PRICE));
}

// -------------------------------------------------------------------------------------------------
// Authorization: every method, wrong callers
// -------------------------------------------------------------------------------------------------

#[test]
fn only_the_provider_can_submit_delivery() {
    let mut fx = new_fixture();
    for who in ["buyer", "outsider"] {
        fx.at(105).call_err(who, "submit_delivery", args![h(9)]);
    }
    assert_eq!(fx.status(), "Funded");
}

#[test]
fn only_the_buyer_can_approve_request_revision_or_refund() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    for who in ["provider", "outsider"] {
        fx.call_err(who, "approve", args![1u32]);
        fx.call_err(who, "request_revision", args![h(5)]);
    }
    fx.at(DELIVERY_DEADLINE + 5);
    // refund path: need a fresh Funded agreement past its deadline
    let mut fx2 = new_fixture();
    for who in ["provider", "outsider"] {
        fx2.at(DELIVERY_DEADLINE + 1).call_err(who, "claim_refund", args![]);
    }
    assert_eq!(fx2.status(), "Funded");
    assert_eq!(fx.status(), "Delivered");
}

#[test]
fn only_the_provider_can_claim_the_review_timeout() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    for who in ["buyer", "outsider"] {
        fx.at(105 + REVIEW_WINDOW + 1).call_err(who, "claim_review_timeout", args![]);
    }
    assert_eq!(fx.status(), "Delivered");
    assert_eq!(fx.vault(), Amount::from(PRICE));
}

// -------------------------------------------------------------------------------------------------
// Wrong state, premature actions, terminal protection
// -------------------------------------------------------------------------------------------------

#[test]
fn actions_before_a_delivery_exists_are_rejected() {
    let mut fx = new_fixture();
    fx.at(105);
    fx.call_err("buyer", "approve", args![1u32]);
    fx.call_err("buyer", "request_revision", args![h(5)]);
    fx.call_err("provider", "claim_review_timeout", args![]);
    fx.call_err("buyer", "claim_refund", args![]); // before the deadline
    assert_eq!(fx.status(), "Funded");
}

#[test]
fn approving_with_the_wrong_delivery_number_is_rejected() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let msg = fx.call_err("buyer", "approve", args![2u32]);
    assert!(msg.contains("Not the latest delivery"), "{msg}");
}

fn assert_terminal_and_inert(fx: &mut Fx, terminal: &str) {
    assert_eq!(fx.status(), terminal);
    fx.at(500);
    fx.call_err("provider", "submit_delivery", args![h(11)]);
    fx.call_err("buyer", "request_revision", args![h(5)]);
    fx.call_err("buyer", "approve", args![1u32]);
    fx.call_err("provider", "claim_review_timeout", args![]);
    fx.call_err("buyer", "claim_refund", args![]);
    assert_eq!(fx.status(), terminal);
    assert_eq!(fx.vault(), Amount::zero());
    fx.assert_conserved();
}

#[test]
fn released_is_terminal_no_duplicate_settlement() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.call_ok("buyer", "approve", args![1u32]);
    assert_terminal_and_inert(&mut fx, "Released");
}

#[test]
fn timeout_settled_is_terminal_no_duplicate_settlement() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(109).call_ok("provider", "claim_review_timeout", args![]);
    assert_terminal_and_inert(&mut fx, "TimeoutSettled");
}

#[test]
fn refunded_is_terminal_no_duplicate_settlement() {
    let mut fx = new_fixture();
    fx.at(DELIVERY_DEADLINE + 1).call_ok("buyer", "claim_refund", args![]);
    assert_terminal_and_inert(&mut fx, "Refunded");
}

// -------------------------------------------------------------------------------------------------
// Events and views
// -------------------------------------------------------------------------------------------------

#[test]
fn settlement_emits_distinct_events_for_approval_and_timeout() {
    let topics = |fx: &mut Fx, who: &str, method: &str, a: Vec<NamedArg>| -> Vec<String> {
        let tx = fx
            .test
            .transaction()
            .call_method(fx.contract, method, a)
            .build_and_seal(&fx.key(who));
        let result = fx.test.execute_expect_success(tx, vec![]);
        result.finalize.events.iter().map(|e| e.topic().to_string()).collect()
    };

    let mut a = new_fixture();
    a.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let t = topics(&mut a, "buyer", "approve", args![1u32]);
    assert!(t.iter().any(|x| x == "JobAgreement.AgreementReleased"), "{t:?}");
    assert!(!t.iter().any(|x| x == "JobAgreement.ReviewTimeoutSettled"), "{t:?}");

    let mut b = new_fixture();
    b.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    let t = topics(&mut b.at(109), "provider", "claim_review_timeout", args![]);
    assert!(t.iter().any(|x| x == "JobAgreement.ReviewTimeoutSettled"), "{t:?}");
    assert!(!t.iter().any(|x| x == "JobAgreement.AgreementReleased"), "{t:?}");

    let mut c = new_fixture();
    let t = topics(&mut c.at(DELIVERY_DEADLINE + 1), "buyer", "claim_refund", args![]);
    assert!(t.iter().any(|x| x == "JobAgreement.AgreementRefunded"), "{t:?}");
}

#[test]
fn view_methods_report_state_and_deadlines() {
    let mut fx = new_fixture();
    fx.at(105).call_ok("provider", "submit_delivery", args![h(9)]);
    fx.at(106).call_ok("buyer", "request_revision", args![h(5)]);
    assert_eq!(fx.status(), "RevisionRequested");
    assert_eq!(fx.view_u64("delivery_deadline"), DELIVERY_DEADLINE);
    assert_eq!(fx.view_u64("review_deadline"), 105 + REVIEW_WINDOW);
    assert_eq!(fx.view_u64("revision_deadline"), 106 + REVISION_WINDOW);
}
