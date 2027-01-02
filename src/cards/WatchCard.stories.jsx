import WatchCard from './WatchCard.jsx';

export default {
    title: 'Cards/WatchCard',
    component: WatchCard,
};

export const Default = {args: {content: {
    title: 'Where to watch',
    country: 'US',
    titles: [
        {
            name: 'The Bear',
            year: 2022,
            kind: 'tv',
            why: '',
            sources: [],
            status: 'available',
            included: ['Hulu'],
            free: [],
            paid: [],
            url: 'https://www.themoviedb.org/tv/136315-the-bear/watch?locale=US',
        },
        {
            name: 'Arrival',
            year: 2016,
            kind: 'movie',
            why: '',
            sources: [],
            status: 'available',
            included: ['Paramount+'],
            free: ['Kanopy', 'Fandango at Home Free'],
            paid: ['Prime Video', 'Apple TV', 'JustWatch TV Store'],
            url: 'https://www.themoviedb.org/movie/329865-arrival/watch?locale=US',
        },
    ],
}}};

export const Suggestions = {args: {content: {
    title: 'Shows like Severance',
    country: 'US',
    titles: [
        {
            name: 'Devs',
            year: 2020,
            kind: 'tv',
            why: "A techno-thriller miniseries about a software engineer investigating a mysterious death at a secretive quantum computing company, sharing Severance's philosophical questions about technology and identity.",
            sources: [
                {name: 'yahoo.com', url: 'https://www.yahoo.com/entertainment/7-best-shows-severance-stream-083000220.html'},
                {name: 'cinemablind.com', url: 'https://www.cinemablind.com/shows-like-severance'},
                {name: 'yahoo.com', url: 'https://www.yahoo.com/entertainment/4-shows-similar-severance-over-223029374.html'},
            ],
            status: 'available',
            included: ['Hulu'],
            free: [],
            paid: ['Prime Video', 'Apple TV', 'Google Play'],
            url: 'https://www.themoviedb.org/tv/81349-devs/watch?locale=US',
        },
        {
            name: 'Maniac',
            year: 2018,
            kind: 'tv',
            why: "Two troubled strangers undergo a mind-bending pharmaceutical trial in a retro-futuristic world, blending dark comedy with surreal sci-fi much like Severance's mysterious procedures.",
            sources: [
                {name: 'yahoo.com', url: 'https://www.yahoo.com/entertainment/7-best-shows-severance-stream-083000220.html'},
                {name: 'cinemablind.com', url: 'https://www.cinemablind.com/shows-like-severance'},
            ],
            status: 'available',
            included: ['Netflix'],
            free: [],
            paid: [],
            url: 'https://www.themoviedb.org/tv/73411-maniac/watch?locale=US',
        },
        {
            name: 'Dark Matter',
            year: 2015,
            kind: 'tv',
            why: "A perplexing sci-fi mystery about a man pulled from his universe and replaced by an alternate version of himself, with a protagonist who shares similarities with Severance's Mark.",
            sources: [
                {
                    name: 'guides.justwatch.com',
                    url: 'https://guides.justwatch.com/us/tv-shows-movies-like-severance-stream-free-apple-plus-trial',
                },
            ],
            status: 'paid',
            included: [],
            free: [],
            paid: ['Google Play'],
            url: 'https://www.themoviedb.org/tv/62425-dark-matter/watch?locale=US',
        },
        {
            name: 'Counterpart',
            year: 2017,
            kind: 'tv',
            why: 'A low-level government worker discovers his agency hides a dimension to an alternate world, exploring dual identities and institutional mystery in the vein of Severance.',
            sources: [{name: 'cinemablind.com', url: 'https://www.cinemablind.com/shows-like-severance'}],
            status: 'paid',
            included: [],
            free: [],
            paid: ['Google Play'],
            url: 'https://www.themoviedb.org/tv/63646-counterpart/watch?locale=US',
        },
        {
            name: 'Upload',
            year: 2020,
            kind: 'tv',
            why: "A satirical sci-fi series about consciousness uploaded to a digital afterlife, questioning identity and corporate control in a way that echoes Severance's themes.",
            sources: [{name: 'cinemablind.com', url: 'https://www.cinemablind.com/shows-like-severance'}],
            status: 'available',
            included: ['Prime Video', 'Hulu'],
            free: ['Amazon Prime Video Free', 'Amazon MX Player'],
            paid: [],
            url: 'https://www.themoviedb.org/tv/86248-upload/watch?locale=US',
        },
    ],
}}};
