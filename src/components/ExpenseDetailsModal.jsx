import { useState } from "react";
import {
    LuCalendar,
    LuCircleAlert,
    LuExternalLink,
    LuPencil,
    LuTrash2,
    LuUser,
    LuUsers,
    LuX,
} from "react-icons/lu";
import CategoryIcon from "./CategoryIcon";
import { resolveMediaUrl } from "../api/axios";
import { CATEGORY_MAP, formatInr } from "../utils/expenseUtils";

const SPLIT_METHOD_LABELS = {
    EQUAL: "Equal Split",
    RATIO: "Ratio / Fraction Split",
    CUSTOM: "Custom Amount Split",
};

const formatDate = (val) => {
    if (!val) return "TBD";
    const match = typeof val === "string" && val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function ExpenseDetailsModal({
    expense,
    currentUserId,
    deleting = false,
    actionError = "",
    onClose,
    onEdit,
    onDelete,
}) {
    const [confirmDelete, setConfirmDelete] = useState(false);

    if (!expense) return null;

    const categoryMeta = CATEGORY_MAP[expense.category] || {
        name: expense.categoryName || expense.category,
        color: "#64748b",
    };

    const isCreator =
        currentUserId !== null &&
        currentUserId !== undefined &&
        String(expense.createdBy?.userId) === String(currentUserId);

    const receiptSrc = resolveMediaUrl(expense.receiptUrl);
    const shares = Array.isArray(expense.shares) ? expense.shares : [];

    return (
        <div
            className="ts-modal-backdrop ts-exp-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-detail-title"
            onClick={() => !deleting && onClose?.()}
        >
            <div
                className="ts-modal-card ts-exp-detail-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="ts-exp-modal-header">
                    <div>
                        <span
                            className="ts-exp-cat-pill"
                            style={{
                                color: categoryMeta.color,
                                background: `${categoryMeta.color}18`,
                            }}
                        >
                            <CategoryIcon category={expense.category} size={13} />
                            <span>
                                {expense.categoryName || categoryMeta.name}
                            </span>
                        </span>
                        <h3 id="expense-detail-title">{expense.title}</h3>
                    </div>
                    <button
                        type="button"
                        className="ts-modal-close"
                        disabled={deleting}
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <LuX size={18} />
                    </button>
                </div>

                <div className="ts-exp-modal-body">
                    {actionError && (
                        <div
                            className="ts-inline-alert is-error"
                            style={{ marginBottom: 14 }}
                        >
                            <LuCircleAlert size={17} />
                            <span>{actionError}</span>
                        </div>
                    )}

                    <div className="ts-exp-detail-amount-banner">
                        <span>Total Expense</span>
                        <strong>{formatInr(expense.amount)}</strong>
                        <small>
                            {SPLIT_METHOD_LABELS[expense.splitMethod] ||
                                expense.splitMethod}
                        </small>
                    </div>

                    <div className="ts-exp-detail-meta">
                        <div>
                            <LuUser size={15} />
                            <span>
                                Paid by{" "}
                                <strong>
                                    {expense.paidBy?.name || "Unknown"}
                                </strong>
                            </span>
                        </div>
                        <div>
                            <LuCalendar size={15} />
                            <span>{formatDate(expense.expenseDate)}</span>
                        </div>
                        <div>
                            <LuUsers size={15} />
                            <span>
                                {shares.length}{" "}
                                {shares.length === 1
                                    ? "participant"
                                    : "participants"}
                            </span>
                        </div>
                    </div>

                    {expense.description && (
                        <div className="ts-exp-detail-section">
                            <h4>Notes</h4>
                            <p>{expense.description}</p>
                        </div>
                    )}

                    {receiptSrc && (
                        <div className="ts-exp-detail-section">
                            <h4>Receipt</h4>
                            <a
                                href={receiptSrc}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ts-exp-receipt-link"
                            >
                                <span>Open Receipt Image</span>
                                <LuExternalLink size={14} />
                            </a>
                        </div>
                    )}

                    <div className="ts-exp-detail-section">
                        <h4>Participant Shares</h4>
                        <div className="ts-exp-shares-breakdown">
                            {shares.map((s) => (
                                <div
                                    key={s.userId}
                                    className="ts-exp-share-line"
                                >
                                    <div>
                                        <strong>
                                            {s.name}
                                            {String(s.userId) ===
                                            String(currentUserId)
                                                ? " (You)"
                                                : ""}
                                        </strong>
                                        {expense.splitMethod === "RATIO" &&
                                            Number(s.ratio) > 0 && (
                                                <span>
                                                    {" "}
                                                    • Ratio {Number(s.ratio)}
                                                </span>
                                            )}
                                    </div>
                                    <strong>{formatInr(s.amount)}</strong>
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="ts-exp-creator-note">
                        Recorded by {expense.createdBy?.name || "Trip member"}.{" "}
                        {!isCreator &&
                            "Only the creator can edit or delete this expense."}
                    </p>

                    {confirmDelete && (
                        <div className="ts-exp-delete-confirm">
                            <p>
                                Permanently delete{" "}
                                <strong>{expense.title}</strong>? Backend rules
                                block deletion once pending or confirmed
                                settlements exist.
                            </p>
                            <div className="ts-exp-delete-confirm-actions">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    disabled={deleting}
                                    onClick={() => setConfirmDelete(false)}
                                >
                                    Keep Expense
                                </button>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--sm ts-btn-danger-solid"
                                    disabled={deleting}
                                    onClick={() => onDelete?.(expense)}
                                >
                                    {deleting
                                        ? "Deleting..."
                                        : "Confirm Delete"}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="ts-exp-modal-footer">
                    {isCreator && !confirmDelete && (
                        <>
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary ts-btn-danger-outline"
                                disabled={deleting}
                                onClick={() => setConfirmDelete(true)}
                            >
                                <LuTrash2 size={14} />
                                <span>Delete</span>
                            </button>
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary"
                                disabled={deleting}
                                onClick={() => onEdit?.(expense)}
                            >
                                <LuPencil size={14} />
                                <span>Edit Expense</span>
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        className="ts-btn ts-btn--primary"
                        disabled={deleting}
                        onClick={onClose}
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ExpenseDetailsModal;
