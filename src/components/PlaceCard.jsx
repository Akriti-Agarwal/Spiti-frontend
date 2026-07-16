function PlaceCard({

    image,
    title,
    altitude,
    famous,
    bestTime,
    description

}){

return(

<div
className="relative group w-64 h-80 rounded-xl overflow-hidden shadow-xl cursor-pointer"
>

<img
src={image}
alt={title}
className="w-full h-full object-cover group-hover:scale-110 duration-500"
/>

<div
className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 duration-500 p-4 text-white flex flex-col justify-center"
>

<h2 className="text-2xl font-bold mb-3">

{title}

</h2>

<p>

📍 Altitude : {altitude}

</p>

<p>

⭐ {famous}

</p>

<p>

📅 {bestTime}

</p>

<p className="mt-3 text-sm">

{description}

</p>

</div>

</div>

)

}

export default PlaceCard;