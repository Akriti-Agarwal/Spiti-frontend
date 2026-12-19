export const EXPENSE_CATEGORIES = [
    {
        id: "TRANSPORT_TRAVELLING",
        name: "Transport / Travelling",
        shortName: "Transport",
        color: "#0d7a6f",
        suggestions: ["Cab", "Fuel", "Bus", "Train"],
    },
    {
        id: "FOOD",
        name: "Food",
        shortName: "Food",
        color: "#d97706",
        suggestions: ["Breakfast", "Lunch", "Dinner", "Snacks"],
    },
    {
        id: "STAY_ACCOMMODATION",
        name: "Stay / Accommodation",
        shortName: "Stay",
        color: "#16423c",
        suggestions: ["Hotel", "Camping", "Accommodation"],
    },
    {
        id: "ACTIVITIES",
        name: "Activities",
        shortName: "Activities",
        color: "#2563eb",
        suggestions: ["Entry Fee", "Adventure Activity"],
    },
    {
        id: "SHOPPING",
        name: "Shopping",
        shortName: "Shopping",
        color: "#9333ea",
        suggestions: ["Supplies", "Souvenirs"],
    },
    {
        id: "OTHERS_MISCELLANEOUS",
        name: "Others / Miscellaneous",
        shortName: "Others",
        color: "#64748b",
        suggestions: [],
    },
];

export const CATEGORY_MAP = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => [c.id, c])
);

export const PAYMENT_METHODS = [
    { id: "UPI", label: "UPI" },
    { id: "CASH", label: "Cash" },
    { id: "BANK_TRANSFER", label: "Bank Transfer" },
    { id: "OTHER", label: "Other" },
];

const inrFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

export const formatInr = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return inrFormatter.format(0);
    return inrFormatter.format(num);
};

export const getTodayLocalYmd = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

/**
 * Parses a decimal money string or number into integer paise if valid (<= 2 decimal places).
 * Returns null if invalid or non-finite.
 */
export const toPaise = (raw) => {
    if (raw === null || raw === undefined) return null;
    const str = String(raw).trim();
    if (!str) return null;
    if (!/^-?\d+(\.\d{1,2})?$/.test(str)) return null;
    const neg = str.startsWith("-");
    const unsigned = neg ? str.slice(1) : str;
    const [whole, frac = ""] = unsigned.split(".");
    const paise = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
    if (!Number.isSafeInteger(paise)) return null;
    return neg ? -paise : paise;
};

export const fromPaise = (paise) => Number((Number(paise || 0) / 100).toFixed(2));

/**
 * Mirrors backend SplitCalculator logic in integer paise so the frontend
 * live preview matches persisted shares down to the exact paisa.
 */
export const calculateSplitPreview = ({
    amount,
    splitMethod,
    selectedUserIds,
    customAmounts = {},
    ratios = {},
}) => {
    const totalPaise = toPaise(amount);
    const sortedIds = [...new Set((selectedUserIds || []).map(Number))]
        .filter((id) => Number.isInteger(id) && id > 0)
        .sort((a, b) => a - b);

    if (sortedIds.length === 0) {
        return {
            valid: false,
            error: "Select at least one trip member to share this expense.",
            perUserPaise: {},
            totalPaise: totalPaise ?? 0,
            allocatedPaise: 0,
            remainingPaise: totalPaise ?? 0,
        };
    }

    if (totalPaise === null || totalPaise <= 0) {
        return {
            valid: false,
            error: "Enter a positive expense amount (up to 2 decimal places).",
            perUserPaise: {},
            totalPaise: 0,
            allocatedPaise: 0,
            remainingPaise: 0,
        };
    }

    const perUserPaise = {};

    if (splitMethod === "EQUAL") {
        const each = Math.floor(totalPaise / sortedIds.length);
        const remainder = totalPaise % sortedIds.length;
        sortedIds.forEach((uid, index) => {
            perUserPaise[uid] = each + (index < remainder ? 1 : 0);
        });
        return {
            valid: true,
            error: "",
            perUserPaise,
            totalPaise,
            allocatedPaise: totalPaise,
            remainingPaise: 0,
        };
    }

    if (splitMethod === "CUSTOM") {
        let allocatedPaise = 0;
        for (const uid of sortedIds) {
            const p = toPaise(customAmounts[uid]);
            if (p === null || p < 0) {
                return {
                    valid: false,
                    error: "Enter valid non-negative amounts (max 2 decimals) for every selected member.",
                    perUserPaise,
                    totalPaise,
                    allocatedPaise,
                    remainingPaise: totalPaise - allocatedPaise,
                };
            }
            perUserPaise[uid] = p;
            allocatedPaise += p;
        }
        const remainingPaise = totalPaise - allocatedPaise;
        if (remainingPaise !== 0) {
            return {
                valid: false,
                error:
                    remainingPaise > 0
                        ? `Custom amounts are short by ${formatInr(fromPaise(remainingPaise))}.`
                        : `Custom amounts exceed the total by ${formatInr(fromPaise(-remainingPaise))}.`,
                perUserPaise,
                totalPaise,
                allocatedPaise,
                remainingPaise,
            };
        }
        return {
            valid: true,
            error: "",
            perUserPaise,
            totalPaise,
            allocatedPaise,
            remainingPaise: 0,
        };
    }

    if (splitMethod === "RATIO") {
        const parsedRatios = [];
        let ratioSum = 0;
        for (const uid of sortedIds) {
            const rawVal = ratios[uid];
            const str = rawVal === undefined || rawVal === null ? "" : String(rawVal).trim();
            if (!str || !/^\d+(\.\d{1,6})?$/.test(str)) {
                return {
                    valid: false,
                    error: "Enter a positive ratio (up to 6 decimals) for every selected member.",
                    perUserPaise: {},
                    totalPaise,
                    allocatedPaise: 0,
                    remainingPaise: totalPaise,
                };
            }
            const num = Number(str);
            if (!Number.isFinite(num) || num <= 0) {
                return {
                    valid: false,
                    error: "All selected member ratios must be greater than 0.",
                    perUserPaise: {},
                    totalPaise,
                    allocatedPaise: 0,
                    remainingPaise: totalPaise,
                };
            }
            parsedRatios.push({ uid, ratio: num });
            ratioSum += num;
        }

        // Largest-remainder apportionment matching backend SplitCalculator
        let assigned = 0;
        const remainders = [];
        for (const { uid, ratio } of parsedRatios) {
            const exact = (totalPaise * ratio) / ratioSum;
            const base = Math.floor(exact + 1e-9);
            assigned += base;
            perUserPaise[uid] = base;
            remainders.push({ uid, rem: exact - base });
        }
        const left = totalPaise - assigned;
        remainders.sort((a, b) => b.rem - a.rem || a.uid - b.uid);
        for (let i = 0; i < left; i += 1) {
            const targetId = remainders[i % remainders.length].uid;
            perUserPaise[targetId] += 1;
        }

        return {
            valid: true,
            error: "",
            perUserPaise,
            totalPaise,
            allocatedPaise: totalPaise,
            remainingPaise: 0,
        };
    }

    return {
        valid: false,
        error: "Unsupported split method.",
        perUserPaise: {},
        totalPaise,
        allocatedPaise: 0,
        remainingPaise: totalPaise,
    };
};

/**
 * Builds strict ExpenseRequest payload matching backend @Valid & SplitCalculator rules.
 * - EQUAL sends { userId } only (no amount/ratio)
 * - RATIO sends { userId, ratio } (no amount)
 * - CUSTOM sends { userId, amount } (no ratio)
 */
export const buildExpensePayload = ({
    title,
    amount,
    category,
    paidByUserId,
    expenseDate,
    description,
    receiptUrl,
    splitMethod,
    selectedUserIds,
    customAmounts,
    ratios,
}) => {
    const sortedIds = [...new Set((selectedUserIds || []).map(Number))]
        .filter((id) => Number.isInteger(id) && id > 0)
        .sort((a, b) => a - b);

    const shares = sortedIds.map((userId) => {
        if (splitMethod === "EQUAL") {
            return { userId };
        }
        if (splitMethod === "CUSTOM") {
            return { userId, amount: Number(Number(customAmounts[userId]).toFixed(2)) };
        }
        return { userId, ratio: Number(ratios[userId]) };
    });

    return {
        title: title.trim(),
        amount: Number(Number(amount).toFixed(2)),
        category,
        paidByUserId: Number(paidByUserId),
        expenseDate,
        description: description?.trim() || null,
        receiptUrl: receiptUrl?.trim() || null,
        splitMethod,
        shares,
    };
};
