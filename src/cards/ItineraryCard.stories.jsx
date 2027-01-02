import ItineraryCard from './ItineraryCard.jsx';

export default {
    title: 'Cards/ItineraryCard',
    component: ItineraryCard,
};

export const Default = {args: {content: {
    title: 'Lisbon, Portugal — 3 days in March',
    before: [
        {
            text: 'March weather: daytime highs around 18°C / 64°F, nighttime lows around 10°C / 50°F. Expect roughly 7–8 hours of sunshine per day and about 8–13 rainy days in the month. Pack a light jacket, layers, rain-resistant shoes, and a small umbrella.',
            sources: [
                {name: 'tripsapien.com', url: 'https://www.tripsapien.com/itineraries/iberia/march-2027'},
                {name: 'tickets-lisbon.com', url: 'https://www.tickets-lisbon.com/travel-guide/best-time-to-visit/lisbon-in-march'},
                {name: 'weather2travel.com', url: 'https://www.weather2travel.com/portugal/lisbon/march'},
                {name: 'tiempo3.com', url: 'https://www.tiempo3.com/europe/portugal/lisboa/lisbon?page=month&month=March'},
                {name: 'weather2travel.com', url: 'https://www.weather2travel.com/portugal/march'},
            ],
        },
        {
            text: 'Book Jerónimos Monastery and Pena Palace (Sintra) timed-entry tickets 3–6 weeks ahead; Sintra palace slots tighten on clear weekends. São Jorge Castle and Oceanário can be booked 1–3 weeks ahead.',
            sources: [{name: 'tickets-lisbon.com', url: 'https://www.tickets-lisbon.com/travel-guide/best-time-to-visit/lisbon-in-march'}],
        },
        {
            text: 'If visiting around March 8, note the EDP Lisbon Half Marathon closes the 25 de Abril Bridge and some roads; central and Belém hotels may be 15–25% pricier that weekend.',
            sources: [{name: 'tickets-lisbon.com', url: 'https://www.tickets-lisbon.com/travel-guide/best-time-to-visit/lisbon-in-march'}],
        },
        {
            text: 'MONSTRA Animation Festival and ModaLisboa Fashion Week may coincide with your visit — check dates.',
            sources: [
                {name: 'tripsapien.com', url: 'https://www.tripsapien.com/itineraries/iberia/march-2027'},
                {name: 'tickets-lisbon.com', url: 'https://www.tickets-lisbon.com/travel-guide/best-time-to-visit/lisbon-in-march'},
            ],
        },
    ],
    days: [
        {
            title: 'Day 1: Central Lisbon & Alfama',
            items: [
                {
                    time: 'Morning',
                    text: 'Start at Praça do Comércio, the riverfront square built after the 1755 earthquake. Walk up Rua Augusta and ride the Santa Justa Lift (1902 cast-iron lift connecting Baixa to Chiado) for views over Rossio, Carmo ruins, and the castle hill.',
                },
                {
                    time: 'Midday',
                    text: 'Head to Castelo de São Jorge. The hilltop castle above Alfama has medieval walls, towers, and some of the clearest views over Baixa and the Tagus. Book timed entry 1–3 weeks ahead.',
                },
                {
                    time: 'Afternoon',
                    text: 'Wander down into Alfama and Graça — steep, irregular lanes with tile walls, miradouros, and fado rooms. Visit Sé de Lisboa (Lisbon Cathedral), a fortress-like Romanesque church at the edge of Alfama near tram 28.',
                },
                {
                    time: 'Evening',
                    text: 'Dine at an Alfama fado restaurant or a Time Out Market / Mercado da Ribeira stall. Try pastéis de nata, bacalhau à brás, grilled sardines, or a bifana sandwich.',
                },
            ],
        },
        {
            title: 'Day 2: Belém & Waterfront',
            items: [
                {
                    time: 'Morning',
                    text: "Take transit west to Belém. Visit Mosteiro dos Jerónimos (Manueline monastery tied to Portugal's maritime expansion) — book timed entry 3–6 weeks ahead, as weekday morning slots go first.",
                },
                {
                    time: 'Late Morning',
                    text: 'See Torre de Belém (Manueline river fortress) and Padrão dos Descobrimentos (Monument to the Discoveries) along the same riverfront. Lines build after late morning, so arrive early.',
                },
                {
                    time: 'Afternoon',
                    text: 'Eat at a Belém pastry shop (try the original pastéis de nata). Then cross to Parque das Nações on the eastern waterfront to visit the Oceanário de Lisboa — its central tank and marine exhibits are the district highlight.',
                },
                {
                    time: 'Evening',
                    text: 'Explore the Parque das Nações riverfront area; consider the cable car. Return to the center for dinner in Cais do Sodré or the Rua das Portas de Santo Antão area.',
                },
            ],
        },
        {
            title: 'Day 3: Sintra Day Trip',
            items: [
                {
                    time: 'Morning',
                    text: 'Take a full-day trip to Sintra (train or organized tour). Book Pena Palace & Park timed-entry tickets 2–4 weeks ahead; clear-weather weekend slots run 10–20% higher. Sintra and Belém are best on clear mornings before Atlantic wind builds.',
                },
                {time: 'Midday', text: 'Explore Pena Palace and its park, and the historic center of Sintra.'},
                {
                    time: 'Afternoon',
                    text: 'If time allows, stop at Cabo da Roca (westernmost point of continental Europe) and Cascais on the coast before returning to Lisbon.',
                },
                {
                    time: 'Evening',
                    text: 'Return to Lisbon. If visiting the Gulbenkian area earlier in the day, the Calouste Gulbenkian Museum holds an art collection, modern center, and gardens. Otherwise, enjoy a final evening in Bairro Alto or Chiado.',
                },
            ],
        },
    ],
    sources: [
        {name: 'tripsapien.com', url: 'https://www.tripsapien.com/itineraries/iberia/march-2027'},
        {name: 'tickets-lisbon.com', url: 'https://www.tickets-lisbon.com/travel-guide/best-time-to-visit/lisbon-in-march'},
        {name: 'weather2travel.com', url: 'https://www.weather2travel.com/portugal/lisbon/march'},
        {name: 'tiempo3.com', url: 'https://www.tiempo3.com/europe/portugal/lisboa/lisbon?page=month&month=March'},
        {name: 'weather2travel.com', url: 'https://www.weather2travel.com/portugal/march'},
    ],
}}};
