import { useMemo, useState } from "react";
import {
    LuCheck,
    LuCircleAlert,
    LuImage,
    LuReceipt,
    LuUsers,
    LuX,
} from "react-icons/lu";
import CategoryIcon from "./CategoryIcon";
import { resolveMediaUrl } from "../api/axios";
import {
    EXPENSE_CATEGORIES,
    buildExpensePayload,
    calculateSplitPreview,
    formatInr,
    fromPaise,
    getTodayLocalYmd,
} from "../utils/expenseUtils";

const getInitials = (name) =>
    (name || "M")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("");

function ExpenseFormModal({
    mode = "create",
    initialExpense = null,
    members = [],
    currentUserId = null,
    submitting = false,
    apiError = "",
    onClose,
    onSubmit,
}) {
    const defaultPayerId = useMemo(() => {
        if (mode === "edit" && initialExpense?.paidBy?.userId) {
            return String(initialExpense.paidBy.userId);
        }
        if (
            currentUserId &&
            members.some((m) => String(m.userId) === String(currentUserId))
        ) {
            return String(currentUserId);
        }
        return members[0]?.userId ? String(members[0].userId) : "";
    }, [mode, initialExpense, currentUserId, members]);

    const [title, setTitle] = useState(() => initialExpense?.title || "");
    const [amount, setAmount] = useState(() =>
        initialExpense?.amount !== undefined && initialExpense?.amount !== null
            ? String(initialExpense.amount)
            : ""
    );
    const [category, setCategory] = useState(
        () => initialExpense?.category || "FOOD"
    );
    const [paidByUserId, setPaidByUserId] = useState(() => defaultPayerId);
    const [expenseDate, setExpenseDate] = useState(
        () => initialExpense?.expenseDate || getTodayLocalYmd()
    );
    const [description, setDescription] = useState(
        () => initialExpense?.description || ""
    );
    const [receiptUrl, setReceiptUrl] = useState(
        () => initialExpense?.receiptUrl || ""
    );
    const [splitMethod, setSplitMethod] = useState(
        () => initialExpense?.splitMethod || "EQUAL"
    );

    const [selectedMemberIds, setSelectedMemberIds] = useState(() => {
        if (mode === "edit" && Array.isArray(initialExpense?.shares)) {
            return initialExpense.shares.map((s) => Number(s.userId));
        }
        return defaultPayerId ? [Number(defaultPayerId)] : [];
    });

    const [customAmounts, setCustomAmounts] = useState(() => {
        const map = {};
        if (mode === "edit" && Array.isArray(initialExpense?.shares)) {
            initialExpense.shares.forEach((s) => {
                map[s.userId] =
                    s.amount !== undefined && s.amount !== null
                        ? String(s.amount)
                        : "";
            });
        }
        return map;
    });

    const [ratios, setRatios] = useState(() => {
        const map = {};
        if (mode === "edit" && Array.isArray(initialExpense?.shares)) {
            initialExpense.shares.forEach((s) => {
                const r = Number(s.ratio);
                map[s.userId] = Number.isFinite(r) && r > 0 ? String(r) : "1";
            });
        } else if (defaultPayerId) {
            map[Number(defaultPayerId)] = "1";
        }
        return map;
    });

    const [formErrors, setFormErrors] = useState({});

    const activeCategoryMeta = useMemo(
        () =>
            EXPENSE_CATEGORIES.find((c) => c.id === category) ||
            EXPENSE_CATEGORIES[0],
        [category]
    );

    const splitPreview = useMemo(
        () =>
            calculateSplitPreview({
                amount,
                splitMethod,
                selectedUserIds: selectedMemberIds,
                customAmounts,
                ratios,
            }),
        [amount, splitMethod, selectedMemberIds, customAmounts, ratios]
    );

    const allSelected =
        members.length > 0 && selectedMemberIds.length === members.length;

    const handleToggleMember = (uid) => {
        const numId = Number(uid);
        setSelectedMemberIds((prev) => {
            const exists = prev.includes(numId);
            if (exists) {
                return prev.filter((id) => id !== numId);
            }
            if (ratios[numId] === undefined) {
                setRatios((r) => ({ ...r, [numId]: "1" }));
            }
            return [...prev, numId];
        });
        setFormErrors((prev) => ({ ...prev, split: "" }));
    };

    const handleToggleSelectAll = () => {
        if (allSelected) {
            setSelectedMemberIds([]);
        } else {
            const allIds = members.map((m) => Number(m.userId));
            setSelectedMemberIds(allIds);
            setRatios((prev) => {
                const next = { ...prev };
                allIds.forEach((id) => {
                    if (next[id] === undefined || next[id] === "") next[id] = "1";
                });
                return next;
            });
        }
        setFormErrors((prev) => ({ ...prev, split: "" }));
    };

    const handlePayerChange = (nextPayerId) => {
        setPaidByUserId(nextPayerId);
        // Include newly selected payer when only 0 or old single payer was selected
        const nextNum = Number(nextPayerId);
        if (
            mode === "create" &&
            nextNum > 0 &&
            selectedMemberIds.length <= 1 &&
            !selectedMemberIds.includes(nextNum)
        ) {
            setSelectedMemberIds([nextNum]);
            setRatios((r) => ({ ...r, [nextNum]: r[nextNum] || "1" }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (submitting) return;

        const errors = {};
        if (!title.trim()) {
            errors.title = "Expense title is required.";
        } else if (title.trim().length > 160) {
            errors.title = "Title must be 160 characters or fewer.";
        }

        const parsedAmt = Number(amount);
        if (
            !String(amount).trim() ||
            !Number.isFinite(parsedAmt) ||
            parsedAmt <= 0 ||
            !/^\d+(\.\d{1,2})?$/.test(String(amount).trim())
        ) {
            errors.amount =
                "Enter a positive amount with up to 2 decimal places.";
        }

        if (!paidByUserId) {
            errors.paidByUserId = "Select who paid for this expense.";
        }

        if (!expenseDate) {
            errors.expenseDate = "Select the expense date.";
        }

        if (receiptUrl.trim().length > 1000) {
            errors.receiptUrl = "Receipt URL must be 1000 characters or fewer.";
        }

        if (!splitPreview.valid) {
            errors.split = splitPreview.error;
        }

        setFormErrors(errors);
        if (Object.keys(errors).length > 0) return;

        const payload = buildExpensePayload({
            title,
            amount,
            category,
            paidByUserId,
            expenseDate,
            description,
            receiptUrl,
            splitMethod,
            selectedUserIds: selectedMemberIds,
            customAmounts,
            ratios,
        });

        onSubmit?.(payload);
    };

    return (
        <div
            className="ts-modal-backdrop ts-exp-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-form-modal-title"
            onClick={() => !submitting && onClose?.()}
        >
            <div
                className="ts-modal-card ts-exp-form-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="ts-exp-modal-header">
                    <div>
                        <span className="ts-modal-eyebrow">
                            {mode === "create"
                                ? "New Trip Expense"
                                : "Edit Expense"}
                        </span>
                        <h3 id="expense-form-modal-title">
                            {mode === "create" ? "Add Expense" : "Update Expense"}
                        </h3>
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

                        {/* Category Cards */}
                        <div className="ts-exp-form-block">
                            <span className="ts-exp-block-label">Category</span>
                            <div className="ts-exp-cat-grid">
                                {EXPENSE_CATEGORIES.map((cat) => {
                                    const active = category === cat.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            className={`ts-exp-cat-option ${
                                                active ? "is-selected" : ""
                                            }`}
                                            onClick={() => setCategory(cat.id)}
                                        >
                                            <span
                                                className="ts-exp-cat-icon"
                                                style={{
                                                    color: cat.color,
                                                    background: `${cat.color}18`,
                                                }}
                                            >
                                                <CategoryIcon
                                                    category={cat.id}
                                                    size={16}
                                                />
                                            </span>
                                            <span>{cat.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Title Suggestions */}
                        {activeCategoryMeta.suggestions.length > 0 && (
                            <div className="ts-exp-suggestions">
                                <span>Suggested:</span>
                                {activeCategoryMeta.suggestions.map((sug) => (
                                    <button
                                        key={sug}
                                        type="button"
                                        className={`ts-exp-sug-chip ${
                                            title.trim().toLowerCase() ===
                                            sug.toLowerCase()
                                                ? "is-active"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setTitle(sug);
                                            setFormErrors((p) => ({
                                                ...p,
                                                title: "",
                                            }));
                                        }}
                                    >
                                        {sug}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Primary Expense Fields */}
                        <div className="ts-exp-form-grid">
                            <div className="ts-field">
                                <label htmlFor="exp-title">
                                    Expense Title <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="exp-title"
                                    type="text"
                                    maxLength={160}
                                    value={title}
                                    onChange={(e) => {
                                        setTitle(e.target.value);
                                        setFormErrors((p) => ({
                                            ...p,
                                            title: "",
                                        }));
                                    }}
                                    placeholder={`e.g. ${
                                        activeCategoryMeta.suggestions[0] ||
                                        "Team expense"
                                    }`}
                                    className={
                                        formErrors.title ? "has-error" : ""
                                    }
                                />
                                {formErrors.title && (
                                    <span className="ts-field-error">
                                        {formErrors.title}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="exp-amount">
                                    Amount (INR &#8377;){" "}
                                    <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="exp-amount"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={amount}
                                    onChange={(e) => {
                                        setAmount(e.target.value);
                                        setFormErrors((p) => ({
                                            ...p,
                                            amount: "",
                                            split: "",
                                        }));
                                    }}
                                    placeholder="0.00"
                                    className={
                                        formErrors.amount ? "has-error" : ""
                                    }
                                />
                                {formErrors.amount && (
                                    <span className="ts-field-error">
                                        {formErrors.amount}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="exp-paid-by">
                                    Paid By <span className="ts-req">*</span>
                                </label>
                                <select
                                    id="exp-paid-by"
                                    value={paidByUserId}
                                    onChange={(e) =>
                                        handlePayerChange(e.target.value)
                                    }
                                    className={
                                        formErrors.paidByUserId
                                            ? "has-error"
                                            : ""
                                    }
                                >
                                    <option value="">Select member...</option>
                                    {members.map((m) => (
                                        <option
                                            key={m.userId}
                                            value={String(m.userId)}
                                        >
                                            {m.name}
                                            {String(m.userId) ===
                                            String(currentUserId)
                                                ? " (You)"
                                                : ""}
                                        </option>
                                    ))}
                                </select>
                                {formErrors.paidByUserId && (
                                    <span className="ts-field-error">
                                        {formErrors.paidByUserId}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field">
                                <label htmlFor="exp-date">
                                    Expense Date <span className="ts-req">*</span>
                                </label>
                                <input
                                    id="exp-date"
                                    type="date"
                                    value={expenseDate}
                                    onChange={(e) => {
                                        setExpenseDate(e.target.value);
                                        setFormErrors((p) => ({
                                            ...p,
                                            expenseDate: "",
                                        }));
                                    }}
                                    className={
                                        formErrors.expenseDate
                                            ? "has-error"
                                            : ""
                                    }
                                />
                                {formErrors.expenseDate && (
                                    <span className="ts-field-error">
                                        {formErrors.expenseDate}
                                    </span>
                                )}
                            </div>

                            <div className="ts-field ts-exp-span-2">
                                <label htmlFor="exp-desc">
                                    Description <span>(Optional)</span>
                                </label>
                                <textarea
                                    id="exp-desc"
                                    rows={2}
                                    maxLength={2000}
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    placeholder="Add notes, route segment, or bill reference..."
                                />
                            </div>

                            <div className="ts-field ts-exp-span-2">
                                <label htmlFor="exp-receipt">
                                    Receipt Image URL <span>(Optional)</span>
                                </label>
                                <div className="ts-exp-receipt-input-wrap">
                                    <LuImage size={15} />
                                    <input
                                        id="exp-receipt"
                                        type="text"
                                        maxLength={1000}
                                        value={receiptUrl}
                                        onChange={(e) => {
                                            setReceiptUrl(e.target.value);
                                            setFormErrors((p) => ({
                                                ...p,
                                                receiptUrl: "",
                                            }));
                                        }}
                                        placeholder="https://... or /uploads/... (hosted receipt image)"
                                    />
                                </div>
                                {receiptUrl.trim() && (
                                    <div className="ts-exp-receipt-preview">
                                        <img
                                            src={resolveMediaUrl(receiptUrl)}
                                            alt="Receipt preview"
                                            onError={(e) => {
                                                e.currentTarget.style.display = "none";
                                            }}
                                            onLoad={(e) => {
                                                e.currentTarget.style.display = "block";
                                            }}
                                        />
                                        <span>Receipt preview</span>
                                    </div>
                                )}
                                {formErrors.receiptUrl && (
                                    <span className="ts-field-error">
                                        {formErrors.receiptUrl}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Participants Selection */}
                        <div className="ts-exp-form-block">
                            <div className="ts-exp-block-head">
                                <span className="ts-exp-block-label">
                                    <LuUsers size={14} />
                                    Share Between ({selectedMemberIds.length} of{" "}
                                    {members.length} selected)
                                </span>
                                <button
                                    type="button"
                                    className="ts-exp-text-btn"
                                    onClick={handleToggleSelectAll}
                                >
                                    {allSelected ? "Clear All" : "Select All"}
                                </button>
                            </div>

                            <div className="ts-exp-member-grid">
                                {members.map((m) => {
                                    const checked = selectedMemberIds.includes(
                                        Number(m.userId)
                                    );
                                    const avatar = resolveMediaUrl(m.pfp);
                                    return (
                                        <label
                                            key={m.userId}
                                            className={`ts-exp-member-chip ${
                                                checked ? "is-checked" : ""
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() =>
                                                    handleToggleMember(m.userId)
                                                }
                                            />
                                            <span className="ts-exp-mini-avatar">
                                                {avatar ? (
                                                    <img
                                                        src={avatar}
                                                        alt={m.name}
                                                    />
                                                ) : (
                                                    getInitials(m.name)
                                                )}
                                            </span>
                                            <span className="ts-exp-member-name">
                                                {m.name}
                                                {String(m.userId) ===
                                                String(currentUserId)
                                                    ? " (You)"
                                                    : ""}
                                            </span>
                                            {checked && (
                                                <LuCheck
                                                    size={14}
                                                    className="ts-exp-check-mark"
                                                />
                                            )}
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Split Method & Live Preview */}
                        <div className="ts-exp-form-block">
                            <div className="ts-exp-block-head">
                                <span className="ts-exp-block-label">
                                    Split Method &amp; Preview
                                </span>
                                <div
                                    className="ts-exp-split-tabs"
                                    role="tablist"
                                >
                                    {[
                                        { id: "EQUAL", label: "Equal Split" },
                                        { id: "RATIO", label: "Ratio / Fraction" },
                                        { id: "CUSTOM", label: "Custom Amount" },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                splitMethod === tab.id
                                            }
                                            className={`ts-exp-split-tab ${
                                                splitMethod === tab.id
                                                    ? "is-active"
                                                    : ""
                                            }`}
                                            onClick={() => {
                                                setSplitMethod(tab.id);
                                                setFormErrors((p) => ({
                                                    ...p,
                                                    split: "",
                                                }));
                                            }}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {selectedMemberIds.length === 0 ? (
                                <p className="ts-exp-muted-note">
                                    Select at least one trip member above to
                                    preview and customize splits.
                                </p>
                            ) : (
                                <div className="ts-exp-split-list">
                                    {members
                                        .filter((m) =>
                                            selectedMemberIds.includes(
                                                Number(m.userId)
                                            )
                                        )
                                        .map((m) => {
                                            const uid = Number(m.userId);
                                            const previewPaise =
                                                splitPreview.perUserPaise[uid];
                                            return (
                                                <div
                                                    key={uid}
                                                    className="ts-exp-split-row"
                                                >
                                                    <span className="ts-exp-split-user">
                                                        {m.name}
                                                        {String(uid) ===
                                                        String(paidByUserId)
                                                            ? " • Payer"
                                                            : ""}
                                                    </span>

                                                    {splitMethod === "RATIO" && (
                                                        <div className="ts-exp-split-input-box">
                                                            <span>Ratio</span>
                                                            <input
                                                                type="number"
                                                                min="0.000001"
                                                                step="any"
                                                                aria-label={`Ratio for ${m.name}`}
                                                                value={
                                                                    ratios[uid] ??
                                                                    "1"
                                                                }
                                                                onChange={(
                                                                    e
                                                                ) => {
                                                                    setRatios(
                                                                        (p) => ({
                                                                            ...p,
                                                                            [uid]:
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                        })
                                                                    );
                                                                    setFormErrors(
                                                                        (p) => ({
                                                                            ...p,
                                                                            split: "",
                                                                        })
                                                                    );
                                                                }}
                                                            />
                                                        </div>
                                                    )}

                                                    {splitMethod === "CUSTOM" && (
                                                        <div className="ts-exp-split-input-box">
                                                            <span>&#8377;</span>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="0.01"
                                                                aria-label={`Custom amount for ${m.name}`}
                                                                value={
                                                                    customAmounts[
                                                                        uid
                                                                    ] ?? ""
                                                                }
                                                                placeholder="0.00"
                                                                onChange={(
                                                                    e
                                                                ) => {
                                                                    setCustomAmounts(
                                                                        (p) => ({
                                                                            ...p,
                                                                            [uid]:
                                                                                e
                                                                                    .target
                                                                                    .value,
                                                                        })
                                                                    );
                                                                    setFormErrors(
                                                                        (p) => ({
                                                                            ...p,
                                                                            split: "",
                                                                        })
                                                                    );
                                                                }}
                                                            />
                                                        </div>
                                                    )}

                                                    <strong className="ts-exp-split-share">
                                                        {previewPaise !==
                                                        undefined
                                                            ? formatInr(
                                                                  fromPaise(
                                                                      previewPaise
                                                                  )
                                                              )
                                                            : "—"}
                                                    </strong>
                                                </div>
                                            );
                                        })}

                                    {splitMethod === "CUSTOM" && (
                                        <div className="ts-exp-allocation-bar">
                                            <span>
                                                Allocated:{" "}
                                                <strong>
                                                    {formatInr(
                                                        fromPaise(
                                                            splitPreview.allocatedPaise
                                                        )
                                                    )}
                                                </strong>
                                            </span>
                                            <span
                                                className={
                                                    splitPreview.remainingPaise ===
                                                    0
                                                        ? "is-balanced"
                                                        : "is-unbalanced"
                                                }
                                            >
                                                Remaining:{" "}
                                                <strong>
                                                    {formatInr(
                                                        fromPaise(
                                                            splitPreview.remainingPaise
                                                        )
                                                    )}
                                                </strong>
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(formErrors.split ||
                                (!splitPreview.valid &&
                                    String(amount).trim() !== "")) && (
                                <p className="ts-field-error" style={{ marginTop: 8 }}>
                                    {formErrors.split || splitPreview.error}
                                </p>
                            )}
                        </div>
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
                            <LuReceipt size={15} />
                            <span>
                                {submitting
                                    ? "Saving..."
                                    : mode === "create"
                                    ? "Save Expense"
                                    : "Save Changes"}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ExpenseFormModal;
