const SIZE = /^(\d+)x(\d+)$/;

export function mediaShape(width, height) {
    if (!(width > 0) || !(height > 0)) {
        return {orientation: undefined, frameStyle: undefined};
    }

    return {
        orientation: height > width ? 'portrait' : 'landscape',
        frameStyle: {aspectRatio: `${width} / ${height}`},
    };
}

export function mediaShapeOfSize(size) {
    const match = SIZE.exec(size || '');

    return match ? mediaShape(Number(match[1]), Number(match[2])) : mediaShape();
}
