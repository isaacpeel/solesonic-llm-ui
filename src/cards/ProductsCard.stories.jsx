import ProductsCard from './ProductsCard.jsx';

export default {
    title: 'Cards/ProductsCard',
    component: ProductsCard,
};

export const Default = {args: {content: {
    title: 'Best robot vacuums under $400',
    recommendation: 'The Roborock Qrevo QV 35A at $399 (38% off from $649) is the standout: it packs LiDAR navigation, dual spinning mops with auto wash/dry, a 7-9 week self-emptying bag, a 4L self-refilling water tank, and SGS-certified anti-tangle brushes — a premium feature set at a mid-range price. Prices are a December 2026 snapshot and may change.',
    products: [
        {
            name: 'Roborock Qrevo QV 35A',
            price: '$399 (down from $649)',
            bestFor: 'Pet owners and hard-floor homes wanting a full hands-free vacuum-and-mop combo',
            pros: [
                '7-9 week self-emptying sealed dust bag',
                '4L self-refilling water tank covers 3,552 sq ft per fill',
                'Auto mop washing and drying after each cycle',
                'SGS-certified 0% hair-tangle side brush and full-rubber spiral main brush',
            ],
            cons: [
                'Dirty water tank needs cleaning after each mop cycle',
                'Only 2.4 GHz WiFi',
                'Third-party cleaning solutions can clog the system',
            ],
            specs: [
                {name: 'Suction', value: '8,000 Pa'},
                {name: 'Navigation', value: 'PreciSense LiDAR'},
                {name: 'Mop system', value: 'Dual spinning mops, 200 RPM, 10mm auto-lift'},
                {name: 'Self-empty interval', value: '7-9 weeks (2.7L bag)'},
                {name: 'Water tank', value: '4L auto-refilling'},
                {name: 'Anti-tangle', value: 'SGS-certified 0% hair tangling'},
            ],
            sources: [{name: 'topchoiceslab.com', url: 'https://topchoiceslab.com/guides/reviews/roborock-qrevo-series-review.php'}],
        },
        {
            name: 'Roborock Q7 M5+',
            price: '',
            bestFor: 'Those wanting maximum suction and a long self-empty interval with vacuum-and-mop in one pass',
            pros: [
                '10,000 Pa suction handles pet hair and carpet debris',
                '7-9 week self-emptying dock',
                'Dual anti-tangle system',
                'Precise LiDAR mapping with multi-floor support',
            ],
            cons: ['Mop is maintenance-only, not deep cleaning', 'Auto-empty cycle is loud'],
            specs: [
                {name: 'Suction', value: '10,000 Pa'},
                {name: 'Navigation', value: 'LiDAR'},
                {name: 'Mop system', value: 'Vacuum and mop combo'},
                {name: 'Self-empty interval', value: '7-9 weeks'},
                {name: 'Anti-tangle', value: 'Dual anti-tangle system'},
            ],
            sources: [{name: 'rosenberryrooms.com', url: 'https://www.rosenberryrooms.com/best-value-robot-vacuums-tested-under-400-dollars'}],
        },
        {
            name: 'Roborock Q5 Max+',
            price: '~$280 (MSRP $599)',
            bestFor: 'All-hardwood or tile homes that want strong vacuuming with a self-empty dock and no mop',
            pros: [
                '7-week self-emptying 2.5L dust bag',
                'Quiet auto-empty cycle',
                '~4 hours runtime covers homes under 2,500 sq ft',
                'Full app control with room scheduling and no-go zones',
            ],
            cons: ['No mopping function'],
            specs: [
                {name: 'Navigation', value: 'LiDAR'},
                {name: 'Mop system', value: 'None'},
                {name: 'Self-empty interval', value: '7 weeks (2.5L bag)'},
                {name: 'Water tank', value: 'N/A'},
            ],
            sources: [{name: 'buyingnerd.com', url: 'https://buyingnerd.com/best-robot-vacuums-under-400-2026'}],
        },
        {
            name: 'Dreame D20 Plus',
            price: '$259',
            bestFor: 'Budget-conscious buyers who want high suction and a self-empty dock without mopping',
            pros: ['13,000 Pa suction — highest in this comparison', '5L self-empty bag', 'Lowest price among the recommended picks'],
            cons: ['No auto mop washing', 'No self-refilling water tank', 'Fewer reviews (233) so less track record'],
            specs: [
                {name: 'Suction', value: '13,000 Pa'},
                {name: 'Navigation', value: 'LDS mapping'},
                {name: 'Self-empty interval', value: '5L bag'},
                {name: 'Anti-tangle', value: 'DuoBrush'},
            ],
            sources: [{name: 'topchoiceslab.com', url: 'https://topchoiceslab.com/guides/reviews/roborock-qrevo-series-review.php'}],
        },
    ],
}}};
