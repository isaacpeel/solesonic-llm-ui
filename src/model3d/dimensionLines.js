const GAP = 0.08;
const TICK = 0.03;

export function formatMm(side) {
    return String(Number(side.toFixed(1)));
}

function crossTick([x, y, z], [directionX, directionY], length) {
    return [
        [x - directionX * length, y - directionY * length, z],
        [x + directionX * length, y + directionY * length, z],
    ];
}

function dimensionLine(start, end, tickDirection, tickLength) {
    return {
        segments: [
            [start, end],
            crossTick(start, tickDirection, tickLength),
            crossTick(end, tickDirection, tickLength),
        ],
        labelPosition: start.map((value, axis) => (value + end[axis]) / 2),
    };
}

export function dimensionLines([width, depth, height], camera) {
    const diagonal = Math.hypot(width, depth, height);
    const gap = diagonal * GAP / 2;
    const tick = diagonal * TICK / 2;
    const nearX = camera.x < 0 ? -1 : 1;
    const nearY = camera.y < 0 ? -1 : 1;
    const bottom = -height / 2;
    const frontY = nearY * (depth / 2 + gap);
    const sideX = nearX * (width / 2 + gap);
    const cornerX = -nearX * (width / 2 + gap);
    const cornerY = nearY * depth / 2;

    return [
        dimensionLine([-width / 2, frontY, bottom], [width / 2, frontY, bottom], [0, 1], tick),
        dimensionLine([sideX, -depth / 2, bottom], [sideX, depth / 2, bottom], [1, 0], tick),
        dimensionLine([cornerX, cornerY, bottom], [cornerX, cornerY, height / 2], [1, 0], tick),
    ];
}
