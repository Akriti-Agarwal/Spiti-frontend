import {
    LuBedDouble,
    LuCar,
    LuPackage,
    LuShoppingBag,
    LuTicket,
    LuUtensils,
} from "react-icons/lu";

const ICON_MAP = {
    TRANSPORT_TRAVELLING: LuCar,
    FOOD: LuUtensils,
    STAY_ACCOMMODATION: LuBedDouble,
    ACTIVITIES: LuTicket,
    SHOPPING: LuShoppingBag,
    OTHERS_MISCELLANEOUS: LuPackage,
};

function CategoryIcon({ category, size = 16 }) {
    const Icon = ICON_MAP[category] || LuPackage;
    return <Icon size={size} aria-hidden="true" />;
}

export default CategoryIcon;
