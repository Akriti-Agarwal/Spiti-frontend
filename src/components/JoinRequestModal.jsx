import { useState } from "react";
import { LuX, LuSend, LuCalendar, LuMapPin, LuShieldCheck } from "react-icons/lu";

function JoinRequestModal({ trip, isResubmit, submitting, onClose, onConfirm }) {
    const [note, setNote] = useState("");

    if (!trip) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onConfirm(trip.id, note.trim());
    };

    return (
        <div
            className="ts-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-modal-title"
            onClick={onClose}
        >
            <div className="ts-modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="ts-modal-header">
                    <div>
                        <span className="ts-modal-eyebrow">
                            {isResubmit ? "Resubmit Application" : "Expedition Membership Request"}
                        </span>
                        <h3 id="join-modal-title">{trip.title}</h3>
                    </div>
                    <button
                        type="button"
                        className="ts-modal-close"
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <LuX size={18} />
                    </button>
                </div>

                <div className="ts-modal-meta">
                    <span>
                        <LuMapPin size={14} /> {trip.destination}
                    </span>
                    <span>
                        <LuCalendar size={14} /> {trip.duration}
                    </span>
                </div>

                <form onSubmit={handleSubmit} className="ts-modal-form">
                    <label htmlFor="join-note">
                        Short note for the expedition lead <span>(optional)</span>
                    </label>
                    <textarea
                        id="join-note"
                        rows={3}
                        placeholder="Share relevant trekking/riding experience, preferred dates, or questions..."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={350}
                    />

                    <div className="ts-modal-notice">
                        <LuShieldCheck size={16} />
                        <p>
                            Submitting a request places your application under{" "}
                            <strong>Pending Approval</strong>. Private trip coordinates,
                            member roster, and expenses unlock only after admin approval for
                            this expedition.
                        </p>
                    </div>

                    <div className="ts-modal-actions">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="ts-btn ts-btn--primary"
                            disabled={submitting}
                        >
                            <LuSend size={15} />
                            <span>
                                {submitting
                                    ? "Submitting..."
                                    : isResubmit
                                    ? "Resubmit Request"
                                    : "Send Join Request"}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default JoinRequestModal;
