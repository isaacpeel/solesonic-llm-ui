import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {Sources} from './CardParts.jsx';
import {fieldsOf, listOf, sourcesOf, textOf, textsOf} from './cardContent.js';

const productOf = (product) => ({
    ...fieldsOf(product, ['name', 'price', 'bestFor']),
    pros: textsOf(product.pros),
    cons: textsOf(product.cons),
    specs: new Map(listOf(product.specs).map(({name, value}) => [textOf(name), textOf(value)]).filter(([name, value]) => name && value)),
    sources: sourcesOf(product),
});

function Points({title, points, kind}) {
    return points.length > 0 && (
        <div>
            <h5>{title}</h5>
            <ul className="product-points" data-kind={kind}>{points.map((point) => <li key={point}>{point}</li>)}</ul>
        </div>
    );
}

function Comparison({products}) {
    const names = [...new Set(products.flatMap(({specs}) => [...specs.keys()]))]
        .filter((name) => products.filter(({specs}) => specs.has(name)).length > 1);

    if (names.length === 0) {
        return null;
    }

    return (
        <div className="stats-section">
            <h4>Side by side</h4>
            <div className="stats-scroll" role="region" aria-label="Specifications" tabIndex={0}>
                <table className="stats-table card-compare">
                    <thead>
                        <tr>
                            <th scope="col"><span className="stats-sr-only">Specification</span></th>
                            {products.map(({name}) => <th scope="col" key={name}>{name}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {names.map((spec) => (
                            <tr key={spec}>
                                <th scope="row">{spec}</th>
                                {products.map(({name, specs}) => <td key={name}>{specs.get(spec) ?? '–'}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function ProductsCard({content}) {
    const products = listOf(content.products).map(productOf).filter(({name}) => name);
    const recommendation = textOf(content.recommendation);

    if (products.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Products'} season="" testId="products-card">
            {recommendation && <p className="card-lead">{recommendation}</p>}
            <ul className="card-list">
                {products.map(({name, price, bestFor, pros, cons, sources}, index) => (
                    <li key={name}>
                        <div className="card-heading">
                            <span className="card-name">{name}</span>
                            {index === 0 && products.length > 1 && recommendation && <span className="card-pill">Top pick</span>}
                            {price && <span className="card-aside">{price}</span>}
                        </div>
                        {bestFor && <p><span className="stats-muted">Best for </span>{bestFor}</p>}
                        {(pros.length > 0 || cons.length > 0) && (
                            <div className="product-columns">
                                <Points title="Good" points={pros} kind="pro"/>
                                <Points title="Not so good" points={cons} kind="con"/>
                            </div>
                        )}
                        <Sources sources={sources}/>
                    </li>
                ))}
            </ul>
            <Comparison products={products}/>
            <footer className="stats-card-footer">Prices are from the sources and can have changed.</footer>
        </StatsCard>
    );
}

Points.propTypes = {title: PropTypes.string.isRequired, points: PropTypes.arrayOf(PropTypes.string).isRequired, kind: PropTypes.string.isRequired};

Comparison.propTypes = {products: PropTypes.array.isRequired};

ProductsCard.propTypes = {content: PropTypes.object.isRequired};

export default ProductsCard;
