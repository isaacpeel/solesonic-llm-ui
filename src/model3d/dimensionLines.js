const LINE_GAP = 14;
const EXTENSION_START = 3;
const EXTENSION_OVERSHOOT = 4;
const LABEL_GAP = 5;
const LABEL_PADDING = 3;
const NUDGE_STEP = 4;
const MAX_NUDGES = 15;
const END_ON_RATIO = 0.2;
const OUTLINE_TOLERANCE = 0.5;
const FRAME_PADDING = 4;

const HEIGHT_AXIS = 2;

const NUDGES = Array.from({length: MAX_NUDGES + 1}, (_, outward) => outward)
    .flatMap((outward) => Array.from({length: 2 * MAX_NUDGES + 1}, (_, index) => [outward, index - MAX_NUDGES]))
    .sort((first, second) => Math.hypot(...first) - Math.hypot(...second));

export function formatMm(side) {
    return String(Number(side.toFixed(1)));
}

export function sizeText(dimensionsMm) {
    return dimensionsMm ? `${dimensionsMm.map(formatMm).join(' × ')} mm` : null;
}

function moved([x, y], [normalX, normalY], distance) {
    return [x + normalX * distance, y + normalY * distance];
}

function middle([startX, startY], [endX, endY]) {
    return [(startX + endX) / 2, (startY + endY) / 2];
}

function projectedCorners(boxSize, project) {
    return Array.from({length: 8}, (_, index) => project(boxSize.map((side, axis) => (index & (1 << axis) ? side / 2 : -side / 2))));
}

function projectedScale(axis, side, project) {
    if (side <= 0) {
        return 0;
    }

    const alongAxis = (position) => project([0, 1, 2].map((index) => (index === axis ? position : 0)));
    const [startX, startY] = alongAxis(-side / 2);
    const [endX, endY] = alongAxis(side / 2);

    return Math.hypot(endX - startX, endY - startY) / side;
}

function edgesAlong(axis, corners) {
    const bit = 1 << axis;

    return corners.flatMap((start, index) => (index & bit ? [] : [{start, end: corners[index | bit]}]));
}

function outwardNormal({start, end}, centre) {
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
    const normal = [-(end[1] - start[1]) / length, (end[0] - start[0]) / length];
    const [middleX, middleY] = middle(start, end);
    const outward = (middleX - centre[0]) * normal[0] + (middleY - centre[1]) * normal[1];

    return outward < 0 ? [-normal[0], -normal[1]] : normal;
}

function reachBeyond({start, normal}, corners) {
    return Math.max(...corners.map(([x, y]) => (x - start[0]) * normal[0] + (y - start[1]) * normal[1]));
}

function outlineEdge(axis, corners, centre) {
    const edges = edgesAlong(axis, corners).map((edge) => {
        const normal = outwardNormal(edge, centre);

        return {...edge, normal, reach: reachBeyond({...edge, normal}, corners)};
    });
    const smallestReach = Math.min(...edges.map(({reach}) => reach));
    const outline = edges.filter(({reach}) => reach <= Math.max(OUTLINE_TOLERANCE, smallestReach));
    const rank = ({start, end}) => {
        const [x, y] = middle(start, end);

        return axis === HEIGHT_AXIS ? -x : y;
    };

    return outline.reduce((best, edge) => (rank(edge) > rank(best) ? edge : best));
}

function labelBox([x, y], [width, height]) {
    return {left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2};
}

function boxesTouch(first, second) {
    return first.left < second.right + LABEL_PADDING && first.right > second.left - LABEL_PADDING
        && first.top < second.bottom + LABEL_PADDING && first.bottom > second.top - LABEL_PADDING;
}

function boxTouchesLine(box, [start, end]) {
    const steps = Math.max(1, Math.ceil(Math.hypot(end[0] - start[0], end[1] - start[1]) / 3));

    return Array.from({length: steps + 1}, (_, step) => [
        start[0] + (end[0] - start[0]) * step / steps,
        start[1] + (end[1] - start[1]) * step / steps,
    ]).some(([x, y]) => x > box.left - 1 && x < box.right + 1 && y > box.top - 1 && y < box.bottom + 1);
}

function clamp(value, size, limit) {
    const margin = size / 2 + FRAME_PADDING;

    return Math.min(Math.max(value, margin), Math.max(margin, limit - margin));
}

function placeLabel(dimension, size, allLines, placedBoxes, frame) {
    const [normalX, normalY] = dimension.normal;
    const halfReach = (Math.abs(normalX) * size[0] + Math.abs(normalY) * size[1]) / 2;
    const closest = moved(middle(...dimension.line), dimension.normal, halfReach + LABEL_GAP);
    const nudged = ([outward, sideways]) => {
        const [x, y] = moved(moved(closest, dimension.normal, outward * NUDGE_STEP), [-normalY, normalX], sideways * NUDGE_STEP);

        return [clamp(x, size[0], frame.width), clamp(y, size[1], frame.height)];
    };
    const isFree = (position) => {
        const box = labelBox(position, size);

        return !placedBoxes.some((placed) => boxesTouch(box, placed)) && !allLines.some((line) => boxTouchesLine(box, line));
    };

    return nudged(NUDGES.find((nudge) => isFree(nudged(nudge))) ?? [0, 0]);
}

export function layoutDimensions({boxSize, project, labelSizes, frame}) {
    const corners = projectedCorners(boxSize, project);
    const centre = [0, 1].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length);

    const edges = boxSize.map((side, axis) => {
        const edge = outlineEdge(axis, corners, centre);

        return {...edge, axis, scale: projectedScale(axis, side, project)};
    });
    const largestScale = Math.max(...edges.map(({scale}) => scale));

    const dimensions = edges
        .filter(({scale}) => scale > largestScale * END_ON_RATIO)
        .map(({axis, start, end, normal}) => ({
            axis,
            normal,
            line: [moved(start, normal, LINE_GAP), moved(end, normal, LINE_GAP)],
            extensions: [start, end].map((point) => [
                moved(point, normal, EXTENSION_START),
                moved(point, normal, LINE_GAP + EXTENSION_OVERSHOOT),
            ]),
        }));
    const allLines = dimensions.flatMap(({line, extensions}) => [line, ...extensions]);
    const placedBoxes = [];

    return dimensions.map((dimension) => {
        const size = labelSizes[dimension.axis];
        const label = placeLabel(dimension, size, allLines, placedBoxes, frame);
        placedBoxes.push(labelBox(label, size));

        return {...dimension, label};
    });
}
