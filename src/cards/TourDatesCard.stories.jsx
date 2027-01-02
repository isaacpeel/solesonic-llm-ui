import TourDatesCard from './TourDatesCard.jsx';

export default {
    title: 'Cards/TourDatesCard',
    component: TourDatesCard,
};

export const Default = {args: {content: {
    title: 'Billie Eilish – confirmed 2027 dates',
    dates: [
        {
            date: '2027-06-25',
            city: 'Glastonbury',
            venue: 'Glastonbury Festival (Pyramid Stage)',
            note: 'festival headliner; weekend of 25–27 June, exact night not specified',
            sources: [{name: 'hellorayo.co.uk', url: 'https://www.hellorayo.co.uk/heat/entertainment/music/billie-eilish'}],
        },
        {
            date: '2027-06-30',
            city: 'Roskilde',
            venue: 'Roskilde Festival (main stage)',
            note: 'festival; her only Scandinavian show of 2027',
            sources: [
                {name: 'readdork.com', url: 'https://readdork.com/track/billie-eilish-you-should-see-me-in-a-crown-live-from-ellen'},
                {name: 'readdork.com', url: 'https://readdork.com/lyrics/billie-eilish-billie-on-getting-older-spotify-commentary'},
                {
                    name: 'ekstrabladet.dk',
                    url: 'https://ekstrabladet.dk/penge/danskernes-forbrug-eksploderer-storbank-peger-paa-en-billie-eilish-effekt/11373397',
                },
            ],
        },
        {
            date: '2027-07-03',
            city: 'London',
            venue: 'BST Hyde Park',
            note: 'festival headliner; tickets on Vivid Seats from $232',
            sources: [
                {
                    name: 'vividseats.com',
                    url: 'https://www.vividseats.com/billie-eilish-tickets-london-hyde-park-7-3-2027--concerts-pop/production/7911663',
                },
                {
                    name: 'nacionale.com',
                    url: 'https://www.nacionale.com/en/articles/who-is-playing-bst-hyde-park-2027-line-up-dates-celine-dion-strokes-raye-billie-eilish',
                },
                {name: 'hellorayo.co.uk', url: 'https://www.hellorayo.co.uk/heat/entertainment/music/billie-eilish'},
                {name: 'readdork.com', url: 'https://readdork.com/track/billie-eilish-you-should-see-me-in-a-crown-live-from-ellen'},
                {name: 'readdork.com', url: 'https://readdork.com/lyrics/billie-eilish-billie-on-getting-older-spotify-commentary'},
                {name: 'trip.com', url: 'https://www.trip.com/guide/events/bst-hyde-park.html'},
            ],
        },
    ],
}}};
