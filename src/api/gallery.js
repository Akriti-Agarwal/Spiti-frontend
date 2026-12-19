import api from "./axios";

// GET /api/trips/{tripId}/gallery?page={page}&size={size}
export const fetchTripGallery = async (tripId, page = 0, size = 24) => {
    const response = await api.get(`/trips/${tripId}/gallery`, {
        params: { page, size },
    });
    return {
        photos: Array.isArray(response.data?.photos)
            ? response.data.photos
            : [],
        page: Number(response.data?.page ?? page),
        size: Number(response.data?.size ?? size),
        totalElements: Number(response.data?.totalElements ?? 0),
    };
};

// POST /api/trips/{tripId}/gallery (multipart file upload)
export const uploadTripPhoto = async (tripId, file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post(`/trips/${tripId}/gallery`, formData);
    return response.data;
};

// GET /api/gallery/photos/{photoId}/image (protected binary image)
export const fetchGalleryPhotoBlob = async (photoId) => {
    const response = await api.get(`/gallery/photos/${photoId}/image`, {
        responseType: "blob",
    });
    return response.data;
};

// DELETE /api/gallery/photos/{photoId}
export const deleteTripPhoto = async (photoId) => {
    await api.delete(`/gallery/photos/${photoId}`);
};
