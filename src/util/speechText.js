import {renderLatexArrows} from './latexArrows.js';

export const MAXIMUM_SEGMENT_CHARACTERS = 1000;

const LETTER_PATTERN = /\p{L}/u;
const SPEAKABLE_PATTERN = /[\p{L}\p{N}]/u;
const WORD_CHARACTER_PATTERN = /[\p{L}\p{N}]/u;

const FENCE_OPEN_PATTERN = /^\s*(`{3,}|~{3,})/;
const QUOTE_PATTERN = /^\s*>\s?/;
const HEADING_PATTERN = /^\s*#{1,6}\s+/;
const BULLET_PATTERN = /^\s*[-*+]\s+(?:\[[ xX]]\s+)?/;
const NUMBERED_PATTERN = /^\s*\d{1,9}[.)]\s/;
const LIST_MARKERS_PATTERN = /^(?:\s*(?:[-*+]|\d{1,9}[.)])\s)+/;
const TABLE_ROW_PATTERN = /^\s*\|/;

const ADDRESS_PATTERN = /(?:https?:\/\/|www\.)[^\s<>]+/iy;
const ADDRESS_TRAILING_PATTERN = /[.,!?;:)\]}'"*_~`|]/;
const TAG_PATTERN = /<(?:!--[\s\S]*?--|\/?[a-zA-Z][^<>]*)>/y;
const TAG_START_PATTERN = /<(?:!--(?![\s\S]*?-->)|\/?[a-zA-Z][^<>]*$|\/?$)/y;
const SHOWN_TAG_PATTERN = /^<(?!!|\/?(?:https?|mailto|www|a|b|i|u|s|em|strong|br|hr|p|div|span|sub|sup|ul|ol|li|dl|dt|dd|img|code|pre|kbd|mark|small|table|thead|tbody|tr|td|th|details|summary|h[1-6])\b)/i;
const EMPHASIS_PATTERN = /\*+|_+|~+/y;
const BACKTICKS_PATTERN = /`+/y;
const CELL_END_PATTERN = /[\p{L}\p{N})\]"']/u;
const LONGEST_CITATION = 12;
const SENTENCE_END_PATTERN = /(?:[^\d\s][.!?…]|\d[!?]|[。！？])["')\]]*\s*$/u;
const CITATION_PATTERN = /^\s*\[?\^?\d+]?\s*$/;

const JOINS_NEXT_PATTERN = /(?:^|[^\p{L}\p{N}])(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|approx|Fig|\p{L})\.["')\]]*\s*$|^\s*\d+[.)]\s*$/iu;

const sentenceSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('en', {granularity: 'sentence'})
    : null;

/*
 * The sentences of a reply that are ready to be spoken. The text grows while it streams, and a
 * segment already returned must never change afterwards, whatever follows it: playback counts
 * segments to know what it has already said. So nothing is returned until the text after it
 * leaves only one way to read it.
 */
export function speechSegments(text, {isFinal = false} = {}) {
    if (!text) {
        return [];
    }

    return readBlocks(normalizeLines(text), isFinal).blocks
        .flatMap(({source, closed}) => splitSentences(renderLatexArrows(plainText(source, closed)), closed))
        .map(tidySegment)
        .filter((segment) => SPEAKABLE_PATTERN.test(segment))
        .flatMap(splitLongSegment);
}

export function normalizeLines(text) {
    return text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n');
}

/* Whether a stream that stops here for a while stops after a whole sentence, outside any code or link. */
export function endsWithSentence(text) {
    const {blocks, inFence} = readBlocks(normalizeLines(text), true);
    const lastBlock = blocks.at(-1);

    if (inFence || !lastBlock) {
        return false;
    }

    const lastText = plainText(lastBlock.source, true);

    return SENTENCE_END_PATTERN.test(lastText)
        && !JOINS_NEXT_PATTERN.test(lastText)
        && SPEAKABLE_PATTERN.test(lastText)
        && lastText === plainText(lastBlock.source, false);
}

function readBlocks(text, isFinal) {
    const lines = text.split('\n');
    const blocks = [];
    let openBlock = null;
    let fence = null;

    const closeOpenBlock = () => {
        if (openBlock) {
            openBlock.closed = true;
            openBlock = null;
        }
    };

    const startBlock = (source, quoted) => {
        closeOpenBlock();
        openBlock = {source, quoted, closed: false};
        blocks.push(openBlock);
    };

    lines.forEach((line, lineIndex) => {
        const lineEnded = isFinal || lineIndex < lines.length - 1;
        /* The last word may still be growing, and so may the marker that decides what the line is. */
        let content = lineEnded ? line : dropTrailing(line, /\S/);
        const quoted = QUOTE_PATTERN.test(content);

        while (QUOTE_PATTERN.test(content)) {
            content = content.replace(QUOTE_PATTERN, '');
        }

        if (fence && fence.quoted && !quoted && lineEnded) {
            fence = null;
        }

        if (fence) {
            const closing = content.trim();

            if (lineEnded && closing.length >= fence.marker.length && closing === fence.marker[0].repeat(closing.length)) {
                fence = null;
            }

            return;
        }

        if (!content.trim()) {
            if (lineEnded) {
                closeOpenBlock();
            }

            return;
        }

        const lineText = content.replace(LIST_MARKERS_PATTERN, '');
        const marker = lineText.match(FENCE_OPEN_PATTERN)?.[1];

        if (marker) {
            if (!lineEnded) {
                return;
            }

            if (marker[0] === '~' || !lineText.slice(lineText.indexOf(marker) + marker.length).includes('`')) {
                closeOpenBlock();
                fence = {marker, quoted};
                return;
            }
        }

        if (HEADING_PATTERN.test(content) || TABLE_ROW_PATTERN.test(content)) {
            startBlock(content.replace(HEADING_PATTERN, ''), quoted);

            if (lineEnded) {
                closeOpenBlock();
            }

            return;
        }

        if (BULLET_PATTERN.test(content)) {
            startBlock(content.replace(BULLET_PATTERN, ''), quoted);
        } else if (!openBlock || NUMBERED_PATTERN.test(content) || (quoted && !openBlock.quoted)) {
            startBlock(content, quoted);
        } else {
            openBlock.source += ` ${content}`;
        }
    });

    if (isFinal) {
        closeOpenBlock();
    }

    return {blocks, inFence: !!fence};
}

/*
 * Reads markdown as the words it shows, in one pass: a reply can be long and is read again on
 * every frame. In an open block, reading stops at a link, code span or tag that has not been
 * closed yet; in a closed one the opening mark is only a character.
 */
function plainText(source, closed) {
    const bracketEnds = matchPairs(source, '[', ']');
    const parenthesisEnds = matchPairs(source, '(', ')');
    const lastCommentEnd = source.lastIndexOf('-->');
    const openLinks = [];
    let output = '';
    let lastVisible = '';
    let index = 0;

    const write = (text) => {
        output += text;
        lastVisible = text.trimEnd().at(-1) ?? lastVisible;
    };

    while (index < source.length) {
        const openLink = openLinks.at(-1);

        if (openLink && index >= openLink.textEnd) {
            openLinks.pop();
            index = Math.max(index, openLink.end);
            continue;
        }

        const limit = openLink?.textEnd ?? source.length;
        const mayStillClose = !closed && !openLink;
        const character = source[index];
        const previous = source[index - 1] ?? ' ';

        if (character === '\\' && index + 1 < limit && /[!-/:-@[-`{-~]/.test(source[index + 1])) {
            write(source[index + 1]);
            index += 2;
            continue;
        }

        if (character === '`') {
            const codeSpan = readCodeSpan(source, index, limit);

            if (codeSpan) {
                write(codeSpan.text);
                index = codeSpan.end;
                continue;
            }

            if (mayStillClose) {
                return output;
            }

            index += 1;
            continue;
        }

        const isImage = character === '!' && source[index + 1] === '[';

        if (character === '[' || isImage) {
            const textStart = isImage ? index + 2 : index + 1;
            const textEnd = bracketEnds.get(textStart - 1);
            const hasAddress = textEnd !== undefined && source[textEnd + 1] === '(';
            const addressEnd = hasAddress ? parenthesisEnds.get(textEnd + 1) : undefined;
            const isComplete = textEnd !== undefined && (!hasAddress || addressEnd < limit);

            if (!isComplete && mayStillClose) {
                return output;
            }

            if (textEnd !== undefined) {
                const end = (isComplete && hasAddress ? addressEnd : textEnd) + 1;

                if ((isImage && isComplete && hasAddress) || isCitation(source, textStart, textEnd)) {
                    index = end;
                    continue;
                }

                openLinks.push({textEnd, end});
            }

            index = textStart;
            continue;
        }

        if (character === '<') {
            const tag = source.startsWith('<!--', index) && index > lastCommentEnd ? null : matchAt(TAG_PATTERN, source, index);

            if (tag && index + tag.length <= limit) {
                write(SHOWN_TAG_PATTERN.test(tag) ? tag.replace(/[<>]/g, '') : ' ');
                index += tag.length;
                continue;
            }

            if (mayStillClose && matchAt(TAG_START_PATTERN, source, index) !== null) {
                return output;
            }
        }

        if (!WORD_CHARACTER_PATTERN.test(previous)) {
            const address = matchAt(ADDRESS_PATTERN, source, index)?.slice(0, limit - index);

            if (address) {
                index += dropTrailing(address, ADDRESS_TRAILING_PATTERN).length;
                continue;
            }
        }

        if (character === '|') {
            write(CELL_END_PATTERN.test(lastVisible) ? ', ' : ' ');
            index += 1;
            continue;
        }

        if (character === '*' || character === '_' || source.startsWith('~~', index)) {
            const marker = matchAt(EMPHASIS_PATTERN, source, index);

            if (isOrdinarySymbol(character, previous, source[index + marker.length] ?? ' ')) {
                write(marker);
            }

            index += marker.length;
            continue;
        }

        write(character);
        index += 1;
    }

    return output;
}

function isOrdinarySymbol(character, previous, following) {
    if (character === '_') {
        return WORD_CHARACTER_PATTERN.test(previous) && WORD_CHARACTER_PATTERN.test(following);
    }

    return character === '*'
        && ((/\s/.test(previous) && /\s/.test(following)) || (/\d/.test(previous) && /\d/.test(following)));
}

function isCitation(source, textStart, textEnd) {
    return textEnd - textStart <= LONGEST_CITATION && CITATION_PATTERN.test(source.slice(textStart, textEnd));
}

function matchAt(stickyPattern, source, index) {
    stickyPattern.lastIndex = index;

    return stickyPattern.exec(source)?.[0] ?? null;
}

/* A loop, because a pattern for a trailing run retries at every character of every run before it. */
function dropTrailing(text, characterPattern) {
    let end = text.length;

    while (end > 0 && characterPattern.test(text[end - 1])) {
        end -= 1;
    }

    return text.slice(0, end);
}

function readCodeSpan(source, start, limit) {
    const marker = matchAt(BACKTICKS_PATTERN, source, start);
    let closingStart = source.indexOf(marker, start + marker.length);

    while (closingStart >= 0 && closingStart < limit) {
        const closing = matchAt(BACKTICKS_PATTERN, source, closingStart);
        const closingEnd = closingStart + closing.length;

        if (closing.length === marker.length && closingEnd <= limit) {
            return {text: source.slice(start + marker.length, closingStart), end: closingEnd};
        }

        closingStart = source.indexOf(marker, closingEnd);
    }

    return null;
}

function matchPairs(source, opening, closing) {
    const ends = new Map();
    const openIndexes = [];

    for (let index = 0; index < source.length; index += 1) {
        if (source[index] === '\\') {
            index += 1;
        } else if (source[index] === opening) {
            openIndexes.push(index);
        } else if (source[index] === closing && openIndexes.length > 0) {
            ends.set(openIndexes.pop(), index);
        }
    }

    return ends;
}

/* Whether a full stop ends a sentence depends on the first letter after it, so an open block waits for one. */
function splitSentences(text, closed) {
    const pieces = sentenceSegmenter ? [...sentenceSegmenter.segment(text)].map(({segment}) => segment) : [text];
    const sentences = [];
    let joinsNext = false;

    pieces.forEach((piece) => {
        if (joinsNext) {
            sentences[sentences.length - 1] += piece;
        } else {
            sentences.push(piece);
        }

        joinsNext = JOINS_NEXT_PATTERN.test(piece);
    });

    if (closed) {
        return sentences;
    }

    while (sentences.length > 0) {
        const heldBack = sentences.pop();

        if (LETTER_PATTERN.test(heldBack)) {
            break;
        }
    }

    return sentences;
}

function tidySegment(segment) {
    const tidied = segment
        .replace(/\(\s*\)/g, '')
        .replace(/\s+/g, ' ')
        .replace(/ ([.,!?;:]+)(?= |$)/g, '$1')
        .replace(/^[\s,;:]+/, '');

    return dropTrailing(tidied, /[\s,;]/);
}

function splitLongSegment(segment) {
    const parts = [];
    let rest = segment;

    while (rest.length > MAXIMUM_SEGMENT_CHARACTERS) {
        const head = rest.slice(0, MAXIMUM_SEGMENT_CHARACTERS);
        const commaIndex = head.lastIndexOf(', ');
        const spaceIndex = head.lastIndexOf(' ');
        let cut = MAXIMUM_SEGMENT_CHARACTERS;

        if (commaIndex > 0) {
            cut = commaIndex + 1;
        } else if (spaceIndex > 0) {
            cut = spaceIndex;
        } else if (/[\uD800-\uDBFF]$/.test(head)) {
            cut -= 1;
        }

        parts.push(rest.slice(0, cut));
        rest = rest.slice(cut).trimStart();
    }

    return [...parts, rest].filter((part) => SPEAKABLE_PATTERN.test(part));
}
