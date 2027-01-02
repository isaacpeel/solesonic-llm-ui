import PlacesCard from './PlacesCard.jsx';

export default {
    title: 'Cards/PlacesCard',
    component: PlacesCard,
};

export const Default = {args: {content: {
    title: "Top ramen in Chicago's West Loop",
    places: [
        {
            name: 'Ramen Takeya',
            area: 'West Loop, Chicago',
            price: '$15-$20',
            knownFor: 'Handmade noodles, sustainably sourced ingredients, unique broth flavors',
            note: 'Known for Tonkotsu Shoyu Ramen, Spicy Miso Ramen, and Takoyaki. Hours and menus change, so check before going.',
            sources: [
                {name: 'monaghansrvc.com', url: 'https://monaghansrvc.com/post/best-of-12-ramen-restaurants-in-west-loop-chicago.p12224'},
                {name: 'instagram.com', url: 'https://www.instagram.com/popular/best-ramen-restaurants-chicago'},
            ],
        },
        {
            name: 'Momotaro',
            area: 'West Loop, Chicago',
            price: '$15-$30',
            knownFor: 'Upscale ramen with exceptional cocktails and high-quality ingredients',
            note: 'Known for Momotaro Classic Ramen, Tonkotsu Ramen, and Gyoza. Hours and menus change, so check before going.',
            sources: [{name: 'monaghansrvc.com', url: 'https://monaghansrvc.com/post/best-of-12-ramen-restaurants-in-west-loop-chicago.p12224'}],
        },
        {
            name: 'RAMEN-SAN Whisky Bar',
            area: 'West Loop, Chicago',
            price: '$15-$25',
            knownFor: 'Extensive Japanese whisky menu, handmade ramen noodles, Japanese decor',
            note: 'Open 11 AM to 11 PM. Known for Tonkotsu ramen, Shoyu ramen, and whisky highballs. Hours and menus change, so check before going.',
            sources: [{name: 'monaghansrvc.com', url: 'https://monaghansrvc.com/post/best-of-12-ramen-restaurants-in-west-loop-chicago.p12224'}],
        },
        {
            name: 'KINTON RAMEN WEST LOOP',
            area: 'West Loop, Chicago',
            price: '$12-$15',
            knownFor: 'Lively atmosphere with communal seating, famous Tonkotsu ramen, craft beers',
            note: 'Open 11:30 AM to 9 PM. Known for Tonkotsu Ramen, Spicy Garlic Ramen, and Veggie Ramen. Hours and menus change, so check before going.',
            sources: [
                {name: 'monaghansrvc.com', url: 'https://monaghansrvc.com/post/best-of-12-ramen-restaurants-in-west-loop-chicago.p12224'},
                {name: 'zaubee.com', url: 'https://zaubee.com/biz/kinton-ramen-west-loop-zdeoa1wf'},
                {name: 'postcard.inc', url: 'https://www.postcard.inc/places/kinton-ramen-west-loop-chicago-xxmIkqLYwdE'},
            ],
        },
        {
            name: 'High Five Ramen',
            area: 'West Loop, Chicago',
            price: '$12-$15',
            knownFor: 'Handmade noodles, sustainable practices, excellent broth',
            note: 'Open 4 PM to 10:30 PM. Known for Tonkotsu Black and Spicy Miso Ramen. Hours and menus change, so check before going.',
            sources: [
                {name: 'monaghansrvc.com', url: 'https://monaghansrvc.com/post/best-of-12-ramen-restaurants-in-west-loop-chicago.p12224'},
                {name: 'instagram.com', url: 'https://www.instagram.com/popular/West-Loop-Food-Scene/reels/DQmefGTkexR'},
            ],
        },
    ],
}}};
