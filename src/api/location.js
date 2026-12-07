
import api from "./axios";

export const updateLocation = async (data) => {
    return api.post("/location/update/1", data);
};
