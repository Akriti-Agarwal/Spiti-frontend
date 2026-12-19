import { useState } from "react";
import { LuCircleAlert, LuSend, LuX } from "react-icons/lu";
import { PAYMENT_METHODS, formatInr, getTodayLocalYmd } from "../utils/expenseUtils";

function SettlementFormModal({
    members = [],
    currentUserId = null,
    suggestions = [],
    prefill = null,
    submitting = false,
    apiError = "",
    onClose,
    onSubmit,
}) {
    const eligibleReceivers = members.filter(
        (m) => String(m.userId) !== String(currentUserId)
    );

    const [receiverUserId, setReceiverUserId] = useState(
        () =>
            (prefill?.receiverUserId && String(prefill.receiverUserId)) ||
            (suggestions[0]?.toUserId && String(suggestions[0].toUserId)) ||
            (eligibleReceivers[0]?.userId &&
                String(eligibleReceivers[0].userId)) ||
            ""
    );
    const [amount, setAmount] = useState(() =>
        prefill?.amount !== undefined && prefill?.amount !== null
            ? String(Number(prefill.amount).toFixed(2))
            : ""
    );
    const [paymentMethod, setPaymentMethod] = useState("UPI");
    const [paymentDate, setPaymentDate] = useState(() => getTodayLocalYmd());
    const [referenceNote, setReferenceNote] = useState("");
    const [errors, setErrors] = useState({});

    const handleSubmit = (e) => {
        e.preventDefault();
        if (submitting) return;

        const nextErrors = {};
        if (!receiverUserId) {
            nextErrors.receiverUserId = "Select the member you paid.";
        }
        const parsed = Number(amount);
        if (
            !String(amount).trim() ||
            !Number.isFinite(parsed) ||
            parsed <= 0 ||
            !/^\d+(\.\d{1,2})?$/.test(String(amount).trim())
        ) {
            nextErrors.amount =
                "Enter a positive settlement amount (up to 2 decimals).";
        }
        if (!paymentDate) {
            nextErrors.paymentDate = "Select the payment date.";
        }
        if (referenceNote.trim().length > 1000) {
            nextErrors.referenceNote = "Note must be 1000 characters or fewer.";
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        onSubmit?.({
            receiverUserId: Number(receiverUserId),
            amount: Number(parsed.toFixed(2)),
            paymentDate,
            paymentMethod,
            referenceNote: referenceNote.trim() || null,
        });
    };

    return (
        <div
            className="ts-modal-backdrop ts-exp-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settlement-modal-title"
            onClick={() => !submitting && onClose?.()}
        >
            <div
                className="ts-modal-card ts-exp-settle-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="ts-exp-modal-header">
                    <div>
                        <span className="ts-modal-eyebrow">Trip Settlement</span>
                        <h3 id="settlement-modal-title">Record Settlement</h3>
                    </div>
                    <button
                        type="button"
                        className="ts-modal-close"
                        disabled={submitting}
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <LuX size={18} />
                    </button>
                </div>

                <form
                    className="ts-exp-modal-form"
                    onSubmit={handleSubmit}
                    noValidate
                >
                    <div className="ts-exp-modal-body">
                        {apiError && (
                            <div
                                className="ts-inline-alert is-error"
                                style={{ marginBottom: 14 }}
                            >
                                <LuCircleAlert size={17} />
                                <span>{apiError}</span>
                            </div>
                        )}

                        <div className="ts-exp-settle-notice">
                            Recorded settlements are sent as{" "}
                            <strong>Pending Confirmation</strong>. Balances
                            update only after the receiver confirms payment.
                        </div>

                        <div className="ts-exp-form-grid">
                            <div className="ts-field ts-exp-span-2">
                                <label htmlFor="settle-receiver">
                                    Receiver <span className="ts-req">*</span>
                                </label>
                                <select
                                    id="settle-receiver"
                                    value={receiverUserId}
                                    onChange={(e) => {
                                        setReceiverUserId(e.target.value);
                                        setErrors((p) => ({
                                            ...p,
                                            receiverUserId: "",
                                        }));
                                    }}
                                    className={
                                        errors.receiverUserId ? "has-error" : ""
                                    }
                                >
                                    <option value="">Select receiver...</option>
                                    {eligibleReceivers.map((m) => (
                                        <option
                                            key={m.userId}
                                            value={String(m.userId)}
                                        >
                                            {m.name}
                                        </option>
                                    ))}
                                </select>
                                {errors.receiverUserId && (
                                    <span className="ts-field-error">
                                        {errors.receiverUserId}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="settle-amount">
                                    Amount (INR &#8377;){" "}
                                    <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="settle-amount"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={amount}
                                    onChange={(e) => {
                                        setAmount(e.target.value);
                                        setErrors((p) => ({ ...p, amount: "" }));
                                    }}
                                    placeholder="0.00"
                                    className={errors.amount ? "has-error" : ""}
                                />
                                {errors.amount && (
                                    <span className="ts-field-error">
                                        {errors.amount}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="settle-date">
                                    Payment Date <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="settle-date"
                                    type="date"
                                    value={paymentDate}
                                    onChange={(e) => {
                                        setPaymentDate(e.target.value);
                                        setErrors((p) => ({
                                            ...p,
                                            paymentDate: "",
                                        }));
                                    }}
                                    className={
                                        errors.paymentDate ? "has-error" : ""
                                    }
                                />
                                {errors.paymentDate && (
                                    <span className="ts-field-error">
                                        {errors.paymentDate}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field ts-exp-span-2">
                                <label htmlFor="settle-method">
                                    Payment Method{" "}
                                    <span className="ts-req">*</span>
                                </label>
                                <div className="ts-exp-method-pills">
                                    {PAYMENT_METHODS.map((pm) => (
                                        <button
                                            key={pm.id}
                                            type="button"
                                            className={`ts-exp-method-pill ${
                                                paymentMethod === pm.id
                                                    ? "is-active"
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                setPaymentMethod(pm.id)
                                            }
                                        >
                                            {pm.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="ts-field ts-exp-span-2">
                                <label htmlFor="settle-note">
                                    Reference / Note <span>(Optional)</span>
                                </label>
                                <textarea
                                    id="settle-note"
                                    rows={2}
                                    maxLength={1000}
                                    value={referenceNote}
                                    onChange={(e) =>
                                        setReferenceNote(e.target.value)
                                    }
                                    placeholder="e.g. UPI transaction ID or cash handed at camp"
                                />
                            </div>
                        </div>

                        {suggestions.length > 0 && (
                            <div className="ts-exp-suggest-hint">
                                Suggested to clear your balance:{" "}
                                <strong>
                                    {formatInr(suggestions[0].amount)}
                                </strong>{" "}
                                to {suggestions[0].toName}
                            </div>
                        )}
                    </div>

                    <div className="ts-exp-modal-footer">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary"
                            disabled={submitting}
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="ts-btn ts-btn--primary"
                            disabled={submitting}
                        >
                            <LuSend size={14} />
                            <span>
                                {submitting
                                    ? "Submitting..."
                                    : "Submit Settlement"}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default SettlementFormModal;
