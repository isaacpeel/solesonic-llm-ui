import {formatMm, layoutDimensions} from './dimensionLines.js';

const SVG = 'http://www.w3.org/2000/svg';

function pathOf(segments) {
    return segments.map(([start, end]) => `M${start.join(' ')}L${end.join(' ')}`).join('');
}

export function createDimensionOverlay(container, boxSize) {
    const element = document.createElement('div');
    element.className = 'generated-3d-model-dimensions';
    element.setAttribute('aria-hidden', 'true');
    element.hidden = true;

    const drawing = document.createElementNS(SVG, 'svg');
    const extensions = document.createElementNS(SVG, 'path');
    extensions.setAttribute('class', 'generated-3d-model-dimension-extension');
    const lines = document.createElementNS(SVG, 'path');
    drawing.append(extensions, lines);

    const labels = boxSize.map(() => document.createElement('span'));
    element.append(drawing, ...labels);
    container.appendChild(element);

    let labelSizes = [];

    return {
        isVisible: () => !element.hidden,
        show: (dimensionsMm) => {
            element.hidden = !dimensionsMm;
            dimensionsMm?.forEach((side, axis) => {
                labels[axis].textContent = `${formatMm(side)} mm`;
            });
            labelSizes = labels.map((label) => {
                label.hidden = false;

                return [label.offsetWidth, label.offsetHeight];
            });
        },
        draw: (project, frame) => {
            const layout = layoutDimensions({boxSize, project, labelSizes, frame});

            lines.setAttribute('d', pathOf(layout.map(({line}) => line)));
            extensions.setAttribute('d', pathOf(layout.flatMap((dimension) => dimension.extensions)));
            labels.forEach((label, axis) => {
                const dimension = layout.find((candidate) => candidate.axis === axis);
                label.hidden = !dimension;

                if (dimension) {
                    const [x, y] = dimension.label;
                    label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
                }
            });
        },
        dispose: () => element.remove(),
    };
}
