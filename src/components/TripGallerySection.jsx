import { useEffect, useMemo, useRef, useState } from "react";
import {
    LuCircleAlert,
    LuImage,
    LuImages,
    LuRefreshCw,
    LuTrash2,
    LuUpload,
    LuX,
} from "react-icons/lu";
import {
    deleteTripPhoto,
    fetchGalleryPhotoBlob,
    uploadTripPhoto,
} from "../api/gallery";
import { extractApiErrorMessage } from "../api/trips";

const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const formatDateTime = (val) => {
    if (!val) return "";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const formatFileSize = (bytes) => {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

/**
 * Fetches protected `/api/gallery/photos/{photoId}/image` bytes using the
 * authenticated Axios client and cleans up its Object URL on unmount.
 */
function AuthGalleryImage({ photoId, alt, className = "" }) {
    const [src, setSrc] = useState("");
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let objectUrl = "";

        fetchGalleryPhotoBlob(photoId)
            .then((blob) => {
                if (!active) return;
                objectUrl = URL.createObjectURL(blob);
                setSrc(objectUrl);
                setFailed(false);
            })
            .catch(() => {
                if (!active) return;
                setFailed(true);
            });

        return () => {
            active = false;
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [photoId]);

    if (failed) {
        return (
            <div className={`ts-gal-img-fallback ${className}`}>
                <LuImage size={22} />
                <span>Image unavailable</span>
            </div>
        );
    }

    if (!src) {
        return <div className={`ts-skeleton ${className}`} />;
    }

    return <img src={src} alt={alt} className={className} />;
}

function TripGallerySection({
    tripId,
    photos = [],
    totalElements = 0,
    loading = false,
    loadingMore = false,
    error = "",
    currentUserId = null,
    isTripAdmin = false,
    onRefreshGallery,
    onLoadMore,
    onToast,
    onAuthExpired,
}) {
    const fileInputRef = useRef(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [fileError, setFileError] = useState("");
    const [uploading, setUploading] = useState(false);

    const [activePhoto, setActivePhoto] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ACCEPTED_MIME_TYPES.has(file.type)) {
            setFileError("Only JPEG, PNG, and WebP images are supported.");
            setSelectedFile(null);
            return;
        }
        if (file.size <= 0 || file.size > MAX_PHOTO_BYTES) {
            setFileError("Image must be between 1 byte and 10 MB.");
            setSelectedFile(null);
            return;
        }

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setFileError("");
        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const clearPendingFile = () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl("");
        setSelectedFile(null);
        setFileError("");
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleUpload = async () => {
        if (!tripId || !selectedFile || uploading) return;
        setUploading(true);
        setFileError("");
        try {
            await uploadTripPhoto(tripId, selectedFile);
            clearPendingFile();
            onToast?.({
                type: "success",
                message: "Photo uploaded to the shared trip gallery.",
            });
            await onRefreshGallery?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setFileError(
                extractApiErrorMessage(err, "Unable to upload photo right now.")
            );
        } finally {
            setUploading(false);
        }
    };

    const canDeleteActivePhoto = useMemo(() => {
        if (!activePhoto) return false;
        if (isTripAdmin) return true;
        return (
            currentUserId !== null &&
            currentUserId !== undefined &&
            String(activePhoto.uploader?.userId) === String(currentUserId)
        );
    }, [activePhoto, isTripAdmin, currentUserId]);

    const handleDeletePhoto = async () => {
        if (!activePhoto || deleting) return;
        setDeleting(true);
        setDeleteError("");
        try {
            await deleteTripPhoto(activePhoto.id);
            setActivePhoto(null);
            setConfirmDelete(false);
            onToast?.({
                type: "success",
                message: "Photo removed from trip gallery.",
            });
            await onRefreshGallery?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setDeleteError(
                extractApiErrorMessage(err, "Unable to delete this photo.")
            );
        } finally {
            setDeleting(false);
        }
    };

    const hasMore = photos.length < totalElements;

    return (
        <div className="ts-ws-section-stack">
            {/* Gallery Header & Upload Bar */}
            <section className="ts-ws-card">
                <div className="ts-ws-card-head">
                    <div>
                        <h2>Shared Trip Gallery</h2>
                        <p>
                            Approved member photos for this expedition (
                            {totalElements}{" "}
                            {totalElements === 1 ? "photo" : "photos"}).
                        </p>
                    </div>
                    <div className="ts-gal-head-actions">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            disabled={loading}
                            onClick={onRefreshGallery}
                        >
                            <LuRefreshCw size={14} />
                            <span>{loading ? "Refreshing..." : "Refresh"}</span>
                        </button>
                        <button
                            type="button"
                            className="ts-btn ts-btn--primary ts-btn--sm"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <LuUpload size={14} />
                            <span>Select Photo</span>
                        </button>
                    </div>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileSelect}
                    style={{ display: "none" }}
                />

                {selectedFile && previewUrl && (
                    <div className="ts-gal-upload-preview">
                        <img
                            src={previewUrl}
                            alt="Selected upload preview"
                        />
                        <div className="ts-gal-upload-meta">
                            <strong>{selectedFile.name}</strong>
                            <span>{formatFileSize(selectedFile.size)}</span>
                        </div>
                        <div className="ts-gal-upload-btns">
                            <button
                                type="button"
                                className="ts-btn ts-btn--secondary ts-btn--sm"
                                disabled={uploading}
                                onClick={clearPendingFile}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="ts-btn ts-btn--teal ts-btn--sm"
                                disabled={uploading}
                                onClick={handleUpload}
                            >
                                <LuUpload size={14} />
                                <span>
                                    {uploading ? "Uploading..." : "Upload Photo"}
                                </span>
                            </button>
                        </div>
                    </div>
                )}

                {fileError && (
                    <div
                        className="ts-inline-alert is-error"
                        style={{ marginTop: 12 }}
                    >
                        <LuCircleAlert size={17} />
                        <span>{fileError}</span>
                    </div>
                )}

                {error && (
                    <div
                        className="ts-inline-alert is-error"
                        style={{ marginTop: 12 }}
                    >
                        <LuCircleAlert size={17} />
                        <span>{error}</span>
                    </div>
                )}

                {loading && photos.length === 0 ? (
                    <div className="ts-gal-grid" style={{ marginTop: 16 }}>
                        <div className="ts-skeleton" style={{ height: 190 }} />
                        <div className="ts-skeleton" style={{ height: 190 }} />
                        <div className="ts-skeleton" style={{ height: 190 }} />
                    </div>
                ) : photos.length === 0 ? (
                    <div className="ts-ws-empty-box" style={{ marginTop: 14 }}>
                        <LuImages size={26} />
                        <p>
                            No photos shared yet. Upload the first moment from
                            this expedition!
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="ts-gal-grid">
                            {photos.map((photo) => (
                                <button
                                    key={photo.id}
                                    type="button"
                                    className="ts-gal-card"
                                    onClick={() => {
                                        setDeleteError("");
                                        setConfirmDelete(false);
                                        setActivePhoto(photo);
                                    }}
                                >
                                    <div className="ts-gal-thumb">
                                        <AuthGalleryImage
                                            photoId={photo.id}
                                            alt={`Uploaded by ${
                                                photo.uploader?.name ||
                                                "Expedition Member"
                                            }`}
                                        />
                                    </div>
                                    <div className="ts-gal-card-foot">
                                        <strong>
                                            {photo.uploader?.name || "Member"}
                                        </strong>
                                        <span>
                                            {formatDateTime(photo.uploadedAt)}
                                        </span>
                                    </div>
                                </button>
                            ))}
                        </div>

                        {hasMore && (
                            <div className="ts-gal-more-wrap">
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    disabled={loadingMore}
                                    onClick={onLoadMore}
                                >
                                    {loadingMore
                                        ? "Loading more..."
                                        : "Load More Photos"}
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* Full Photo Preview Modal */}
            {activePhoto && (
                <div
                    className="ts-modal-backdrop ts-exp-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="gal-modal-title"
                    onClick={() => !deleting && setActivePhoto(null)}
                >
                    <div
                        className="ts-modal-card ts-gal-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="ts-exp-modal-header">
                            <div>
                                <span className="ts-modal-eyebrow">
                                    Trip Photo
                                </span>
                                <h3 id="gal-modal-title">
                                    Uploaded by{" "}
                                    {activePhoto.uploader?.name || "Member"}
                                </h3>
                            </div>
                            <button
                                type="button"
                                className="ts-modal-close"
                                disabled={deleting}
                                onClick={() => setActivePhoto(null)}
                                aria-label="Close photo preview"
                            >
                                <LuX size={18} />
                            </button>
                        </div>

                        <div className="ts-exp-modal-body">
                            {deleteError && (
                                <div
                                    className="ts-inline-alert is-error"
                                    style={{ marginBottom: 12 }}
                                >
                                    <LuCircleAlert size={17} />
                                    <span>{deleteError}</span>
                                </div>
                            )}

                            <div className="ts-gal-lightbox-img-wrap">
                                <AuthGalleryImage
                                    photoId={activePhoto.id}
                                    alt={`Trip photo by ${
                                        activePhoto.uploader?.name || "Member"
                                    }`}
                                    className="ts-gal-lightbox-img"
                                />
                            </div>

                            <div className="ts-gal-lightbox-meta">
                                <span>
                                    Uploaded:{" "}
                                    {formatDateTime(activePhoto.uploadedAt)}
                                </span>
                                <span>
                                    Size: {formatFileSize(activePhoto.size)}
                                </span>
                            </div>

                            {confirmDelete && (
                                <div className="ts-exp-delete-confirm">
                                    <p>
                                        Permanently delete this photo from the
                                        shared trip gallery?
                                    </p>
                                    <div className="ts-exp-delete-confirm-actions">
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--secondary ts-btn--sm"
                                            disabled={deleting}
                                            onClick={() =>
                                                setConfirmDelete(false)
                                            }
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            className="ts-btn ts-btn--sm ts-btn-danger-solid"
                                            disabled={deleting}
                                            onClick={handleDeletePhoto}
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
                            {canDeleteActivePhoto && !confirmDelete && (
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn-danger-outline"
                                    disabled={deleting}
                                    onClick={() => setConfirmDelete(true)}
                                >
                                    <LuTrash2 size={14} />
                                    <span>Delete Photo</span>
                                </button>
                            )}
                            <button
                                type="button"
                                className="ts-btn ts-btn--primary"
                                disabled={deleting}
                                onClick={() => setActivePhoto(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default TripGallerySection;
