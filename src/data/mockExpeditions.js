import spitiLocalImg from "../assets/spiti.jpg";
import zanskarLocalImg from "../assets/destinations/zanskar.jpg";
import rajasthanLocalImg from "../assets/destinations/rajasthan.jpg";
import kashmirLocalImg from "../assets/destinations/kashmir.jpg";
import meghalayaLocalImg from "../assets/destinations/meghalaya.jpg";
import uttarakhandLocalImg from "../assets/destinations/uttarakhand.jpg";
import expeditionFallbackImg from "../assets/expedition-fallback.svg";

/**
 * TEMPORARY MOCK / PREVIEW DATA LAYER
 * -------------------------------------------------------------------------
 * Used ONLY when the Spring Boot backend does not yet expose the corresponding
 * TripSync 2.0 multi-trip discovery or membership-request endpoints.
 * Replace or remove once GET /api/trips, GET /api/trips/:id/itinerary,
 * GET /api/trips/my-requests, and POST /api/trips/:id/join are live.
 */

export const FALLBACK_COVER_IMAGE = expeditionFallbackImg;

export const MOCK_EXPEDITIONS = [
    {
        id: 1,
        title: "Spiti Valley High-Altitude Circuit",
        destination: "Spiti Valley, Himachal Pradesh",
        region: "Spiti Valley",
        description:
            "Traverse ancient monasteries, fossil villages, and alpine moon lakes across one of India's most dramatic cold-desert mountain corridors.",
        coverImage: spitiLocalImg,
        start_date: "2027-06-14",
        end_date: "2027-06-22",
        duration: "9 Days / 8 Nights",
        durationDays: 9,
        status: "UPCOMING",
        difficulty: "Moderate–Challenging",
        altitude: "4,590 m max",
        highlights: ["Key Monastery", "Hikkim Post Office", "Chandratal Lake", "Chitkul"],
        spotsTotal: 14,
        spotsRemaining: 4,
        featured: true,
    },
    {
        id: 2,
        title: "Ladakh Passes & Pangong Traverse",
        destination: "Leh & Nubra Valley, Ladakh",
        region: "Ladakh",
        description:
            "Cross Khardung La and Chang La on a curated overland expedition linking Nubra sand dunes, TurTuk frontier hamlets, and Pangong Tso.",
        coverImage:
            "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
        start_date: "2027-07-08",
        end_date: "2027-07-17",
        duration: "10 Days / 9 Nights",
        durationDays: 10,
        status: "UPCOMING",
        difficulty: "Challenging",
        altitude: "5,359 m max",
        highlights: ["Khardung La", "Nubra Valley", "Pangong Tso", "Turtuk Village"],
        spotsTotal: 12,
        spotsRemaining: 3,
        featured: false,
    },
    {
        id: 3,
        title: "Zanskar & Suru Valley Overland",
        destination: "Padum & Kargil, Ladakh",
        region: "Ladakh",
        description:
            "Currently en route across the remote Pensi La glacier corridor and cliffside Phuktal Gompa with live squad telemetry for approved members.",
        coverImage:
            "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80",
        start_date: "2026-12-10",
        end_date: "2026-12-20",
        duration: "11 Days / 10 Nights",
        durationDays: 11,
        status: "ONGOING",
        difficulty: "Expedition Grade",
        altitude: "4,400 m max",
        highlights: ["Drang-Drung Glacier", "Phuktal Monastery", "Shinku La", "Suru Valley"],
        spotsTotal: 10,
        spotsRemaining: 0,
        featured: false,
    },
    {
        id: 4,
        title: "Kashmir Great Lakes Alpine Trek",
        destination: "Sonamarg to Naranag, Kashmir",
        region: "Kashmir",
        description:
            "Seven glacial alpine lakes, wildflower meadows, and granite ridges across the Kashmir Himalayas with experienced mountain leads.",
        coverImage:
            "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=80",
        start_date: "2027-08-03",
        end_date: "2027-08-10",
        duration: "8 Days / 7 Nights",
        durationDays: 8,
        status: "UPCOMING",
        difficulty: "Moderate",
        altitude: "4,190 m max",
        highlights: ["Vishansar Lake", "Gadsar Pass", "Gangabal", "Naranag Trail"],
        spotsTotal: 16,
        spotsRemaining: 6,
        featured: false,
    },
    {
        id: 5,
        title: "Meghalaya Living Root & Canyon Trail",
        destination: "Shillong, Nongriat & Dawki, Meghalaya",
        region: "Meghalaya",
        description:
            "Explore mist-draped limestone caves, double-decker living root bridges, and crystal river gorges across the Khasi and Jaintia Hills.",
        coverImage:
            "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80",
        start_date: "2027-02-12",
        end_date: "2027-02-18",
        duration: "7 Days / 6 Nights",
        durationDays: 7,
        status: "UPCOMING",
        difficulty: "Easy–Moderate",
        altitude: "1,960 m max",
        highlights: ["Nongriat Root Bridge", "Laitlum Canyon", "Dawki River", "Mawlynnong"],
        spotsTotal: 15,
        spotsRemaining: 7,
        featured: false,
    },
    {
        id: 6,
        title: "Rajasthan Desert Forts & Thar Caravan",
        destination: "Jodhpur, Jaisalmer & Barmer, Rajasthan",
        region: "Rajasthan",
        description:
            "Architectural heritage trails from Mehrangarh citadel to remote Thar dune bivouacs beneath dark desert skies.",
        coverImage:
            "https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1200&q=80",
        start_date: "2027-01-18",
        end_date: "2027-01-24",
        duration: "7 Days / 6 Nights",
        durationDays: 7,
        status: "UPCOMING",
        difficulty: "Easy",
        altitude: "450 m max",
        highlights: ["Mehrangarh Fort", "Sam Sand Dunes", "Kuldhara", "Jaisalmer Havelis"],
        spotsTotal: 18,
        spotsRemaining: 5,
        featured: false,
    },
    {
        id: 7,
        title: "Uttarakhand Valley of Flowers & Hemkund",
        destination: "Joshimath & Govindghat, Uttarakhand",
        region: "Uttarakhand",
        description:
            "Completed monsoon-end botanical expedition through UNESCO alpine meadows and high-altitude glacial shrines in Garhwal.",
        coverImage: uttarakhandLocalImg,
        start_date: "2026-09-05",
        end_date: "2026-09-11",
        duration: "7 Days / 6 Nights",
        durationDays: 7,
        status: "COMPLETED",
        difficulty: "Moderate",
        altitude: "4,329 m max",
        highlights: ["Valley of Flowers", "Hemkund Sahib", "Ghangaria", "Mana Village"],
        spotsTotal: 14,
        spotsRemaining: 0,
        featured: false,
    },
];

export const MOCK_TRIP_ITINERARIES = {
    1: [
        {
            id: 101,
            dayNumber: 1,
            title: "Shimla to Chitkul via Kinnaur Valley",
            location: "Chitkul (3,450 m)",
            description:
                "Depart early along the Hindustan–Tibet highway through carved cliffside tunnels into the Baspa river valley and India's last inhabited border village.",
            image: "https://discoverindiabycar.com/wp-content/uploads/2025/02/Chitkul-Indias-last-village-1024x585.webp",
        },
        {
            id: 102,
            dayNumber: 2,
            title: "Chitkul to Tabo Monastery",
            location: "Tabo (3,280 m)",
            description:
                "Cross Khab Sangam where the Spiti meets the Sutlej, ascending into arid canyon terrain to explore the 1,000-year-old mud-brick murals of Tabo.",
            image: "https://www.swantour.com/blogs/wp-content/uploads/2020/01/Tabo-Monastery.jpg",
        },
        {
            id: 103,
            dayNumber: 3,
            title: "Dhankar Cliff Gompa & Kaza Acclimatisation",
            location: "Kaza (3,800 m)",
            description:
                "Hike above Dhankar Monastery overlooking the Pin–Spiti confluence before checking into basecamp in Kaza for altitude rest.",
            image: spitiLocalImg,
        },
        {
            id: 104,
            dayNumber: 4,
            title: "Key Monastery, Kibber & Chicham Bridge",
            location: "Kibber / Chicham (4,270 m)",
            description:
                "Morning prayers at Key Monastery followed by Asia's highest suspension bridge at Chicham and snow-leopard habitat ridges.",
            image: spitiLocalImg,
        },
        {
            id: 105,
            dayNumber: 5,
            title: "Langza Fossil Plateau, Hikkim & Komic",
            location: "Hikkim (4,440 m)",
            description:
                "Mail postcards from the world's highest post office at Hikkim and visit Langza's giant Buddha overlooking Chau Chau Kang Nilda.",
            image: "https://i.pinimg.com/originals/e0/58/44/e058449d3d4e15fe6024b283e93ce80e.jpg",
        },
        {
            id: 106,
            dayNumber: 6,
            title: "Kunzum Pass to Chandratal Moon Lake",
            location: "Chandratal (4,300 m)",
            description:
                "Cross Kunzum La (4,590 m) to reach the crescent-shaped glacial waters of Chandratal Lake for an overnight alpine camp.",
            image: "https://tse4.mm.bing.net/th/id/OIP.Emdl4K4EQSRn3DyyXpioAAHaE8?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",
        },
    ],
    2: [
        {
            id: 201,
            dayNumber: 1,
            title: "Leh Arrival & Acclimatisation Walk",
            location: "Leh (3,500 m)",
            description:
                "Hydration, oxygen baseline checks, and an evening sunset ascent to Shanti Stupa overlooking the Indus basin.",
            image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
        },
        {
            id: 202,
            dayNumber: 2,
            title: "Sham Valley Monasteries & Magnetic Hill",
            location: "Alchi / Likir",
            description:
                "Gentle altitude prep visiting Sangam confluence, Likir, and the ancient Kashmiri-style frescoes at Alchi.",
            image: "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80",
        },
        {
            id: 203,
            dayNumber: 3,
            title: "Across Khardung La to Nubra Valley",
            location: "Hunder (3,048 m)",
            description:
                "Ascend the 5,359 m Khardung La pass and descend into the Shyok valley's silver sand dunes and Diskit Gompa.",
            image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
        },
    ],
};

/**
 * Initial preview membership requests so the user can immediately inspect
 * Pending, Approved, and Rejected states when backend /trips/my-requests is unavailable.
 */
export const MOCK_MY_REQUESTS = [
    {
        requestId: "req-101",
        tripId: 1,
        status: "APPROVED",
        requestedAt: "2026-12-02T09:15:00Z",
        reviewedAt: "2026-12-03T14:20:00Z",
        note: "Experienced high-altitude driver & photographer.",
        reviewComment: "Welcome aboard! Your expedition workspace is active.",
    },
    {
        requestId: "req-102",
        tripId: 2,
        status: "PENDING",
        requestedAt: "2026-12-14T11:30:00Z",
        reviewedAt: null,
        note: "Available for the full July window; carrying personal medical kit.",
        reviewComment: null,
    },
    {
        requestId: "req-103",
        tripId: 3,
        status: "REJECTED",
        requestedAt: "2026-11-20T08:00:00Z",
        reviewedAt: "2026-11-22T17:45:00Z",
        note: "Joining late mid-route from Kargil.",
        reviewComment: "Batch capacity reached for December window; feel free to reapply for next departure.",
    },
];

export const DESTINATIONS_CATALOG = [
    {
        name: "Spiti Valley",
        subtitle: "Himachal Pradesh",
        tagline: "High-altitude monasteries & moon lakes",
        season: "May – Oct",
        image: spitiLocalImg,
    },
    {
        name: "Ladakh",
        subtitle: "Trans-Himalaya",
        tagline: "5,000m passes & glacier-fed valleys",
        season: "Jun – Sep",
        image: zanskarLocalImg,
    },
    {
        name: "Rajasthan",
        subtitle: "Thar & Aravalli",
        tagline: "Sandstone citadels & desert starlight",
        season: "Nov – Feb",
        image: rajasthanLocalImg,
    },
    {
        name: "Kashmir",
        subtitle: "Pir Panjal & Zabarwan",
        tagline: "Alpine tarns, pine meadows & passes",
        season: "Jul – Sep",
        image: kashmirLocalImg,
    },
    {
        name: "Meghalaya",
        subtitle: "Khasi & Jaintia Hills",
        tagline: "Waterfalls, canyons & subtropical trails",
        season: "Oct – Apr",
        image: meghalayaLocalImg,
    },
    {
        name: "Uttarakhand",
        subtitle: "Garhwal & Kumaon",
        tagline: "Glacial valleys & Himalayan sanctuaries",
        season: "May – Oct",
        image: uttarakhandLocalImg,
    },
];

export const EDITORIAL_STORIES = [
    {
        id: "ed-1",
        tag: "Field Guide",
        readTime: "5 min read",
        title: "Acclimatising Above 4,000m: Pacing Your Spiti & Ladakh Ascent",
        excerpt:
            "Why incremental elevation gains in Tabo, Kaza, and Leh dramatically improve expedition safety and trail stamina.",
        region: "Spiti Valley",
        image: spitiLocalImg,
        tripId: 1,
    },
    {
        id: "ed-2",
        tag: "Route Dispatch",
        readTime: "4 min read",
        title: "Inside the Zanskar Overland: Crossing Shinku La & Drang-Drung",
        excerpt:
            "A closer look at how small-group convoy spacing and real-time GPS check-ins keep remote mountain crossings coordinated.",
        region: "Zanskar",
        image: zanskarLocalImg,
        tripId: 2,
    },
    {
        id: "ed-3",
        tag: "Seasonal Pick",
        readTime: "6 min read",
        title: "Subtropical Canyons of Meghalaya: Packing for Misty Trail Days",
        excerpt:
            "From Nongriat's 3,500 stone steps to clear winter waters in Dawki—essential gear and trail etiquette for Northeast India.",
        region: "Meghalaya",
        image: meghalayaLocalImg,
        tripId: 5,
    },
];
