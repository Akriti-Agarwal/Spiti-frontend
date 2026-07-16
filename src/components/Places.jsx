import PlaceCard from "./PlaceCard";

const places = [

{

title:"Chitkul",

image:"https://discoverindiabycar.com/wp-content/uploads/2025/02/Chitkul-Indias-last-village-1024x585.webp",

altitude:"3450 m",

famous:"Last village of India",

bestTime:"May - October",

description:"Beautiful Himalayan village beside Baspa River."

},

{

title:"Tabo",

image:"https://www.swantour.com/blogs/wp-content/uploads/2020/01/Tabo-Monastery.jpg",

altitude:"3280 m",

famous:"1000 year old monastery",

bestTime:"May - October",

description:"Known as Ajanta of Himalayas."

},

{

title:"Kaza",

image:"https://media.gettyimages.com/id/169744814/photo/moreng-village-spiti-valley.jpg?s=612x612&w=0&k=20&c=UokYPm3T6sj63uOQ4_s6A8jvKE1zpSx3bVrDuSlgxtc=",

altitude:"3800 m",

famous:"Heart of Spiti",

bestTime:"May - September",

description:"Base town for every traveller."

},

{

title:"Hikkim",

image:"https://th.bing.com/th/id/R.9e377a29b3db32dc8a3818e02925cf4b?rik=r3%2bMX%2byENeOaJg&pid=ImgRaw&r=0",

altitude:"4440 m",

famous:"Highest Post Office",

bestTime:"May -October",

description:"Send postcards from world's highest post office."

},

{

title:"Chandrataal",

image:"https://tse4.mm.bing.net/th/id/OIP.Emdl4K4EQSRn3DyyXpioAAHaE8?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",

altitude:"4300 m",

famous:"Moon Lake",

bestTime:"June - September",

description:"Crystal clear alpine lake."

},

{

title:"Langza",

image:"https://i.pinimg.com/originals/e0/58/44/e058449d3d4e15fe6024b283e93ce80e.jpg",

altitude:"3900 m",

famous:"Fossil Village",

bestTime:"May - September",

description:"Known for giant Buddha statue."

}

];

function Places(){

return(

<section
id="places"
className="py-16 bg-slate-950"
>

<h1
className="text-center text-4xl font-bold text-cyan-400 mb-12"
>

Explore Spiti

</h1>

<div
className="max-w-7xl mx-auto grid md:grid-cols-3 gap-10 px-6"
>

{

places.map((place,index)=>(

<PlaceCard
key={index}
{...place}
/>

))

}

</div>

</section>

)

}

export default Places;