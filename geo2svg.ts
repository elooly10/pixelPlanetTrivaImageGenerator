// Cache for projection transforms
export type point = [number, number];
export type polygon = point[];
export type multiPolygon = polygon[];
export type boundaries = { west: number, east: number, north: number, south: number }
export type transform = { scale: number; translateX: number; translateY: number, projection: (p: point) => point };
export type geo = ({
    coordinates: polygon;
    type: 'Polygon';
} | {
    coordinates: multiPolygon;
    type: 'MultiPolygon';
}) | {
    coordinates: point;
    type: 'Point';
}
export type canvas = { width: number; height: number };
function getRawProjection(scale: number) {
    const mapLngDelta = 360;
    const worldMapWidth = ((scale / mapLngDelta) * 180) / Math.PI;

    return (p: point) => {
        const latitudeRad = p[1] * Math.PI / 180;
        const x = (p[0] + 180) * (scale / mapLngDelta);
        const y = (worldMapWidth / 2 * Math.log((1 + Math.sin(latitudeRad)) / (1 - Math.sin(latitudeRad))));
        return [x, y] as point;
    }
}


function getProjectionTransform(boundaries: boundaries, canvas: canvas): transform {
    const center: point = [
        (boundaries.west + boundaries.east) / 2,
        (boundaries.north + boundaries.south) / 2
    ];

    const projectRaw = getRawProjection(Math.max(canvas.width, canvas.height));

    const samples: point[] = [
        [boundaries.west, boundaries.north],
        [boundaries.east, boundaries.north],
        [boundaries.east, boundaries.south],
        [boundaries.west, boundaries.south],
        [(boundaries.west + boundaries.east) / 2, boundaries.north],
        [(boundaries.west + boundaries.east) / 2, boundaries.south],
        [boundaries.west, (boundaries.north + boundaries.south) / 2],
        [boundaries.east, (boundaries.north + boundaries.south) / 2],
        center
    ];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    for (const p of samples) {
        const proj = projectRaw(p);
        if (proj[0] < minX) minX = proj[0];
        if (proj[0] > maxX) maxX = proj[0];
        if (proj[1] < minY) minY = proj[1];
        if (proj[1] > maxY) maxY = proj[1];
    }

    const projWidth = maxX - minX;
    const projHeight = maxY - minY;

    // We want to fit this into canvas with padding
    const availWidth = canvas.width;
    const availHeight = canvas.height;

    const scaleX = availWidth / projWidth;
    const scaleY = availHeight / projHeight;
    const scale = Math.min(scaleX, scaleY);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const transform: transform = {
        scale: scale,
        translateX: canvas.width / 2 - centerX * scale,
        translateY: canvas.height / 2 - centerY * scale,
        projection: projectRaw
    };
    function projection(p: point): point {
        const raw = projectRaw(p);
        const scale = transform.scale;
        const centerX = (canvas.width / 2 - transform.translateX) / transform.scale;
        const centerY = (canvas.height / 2 - transform.translateY) / transform.scale; // This was derived assuming "center + offset".
        const finalX = (raw[0] - centerX) * scale + canvas.width / 2;
        const finalY = canvas.height / 2 - (raw[1] - centerY) * scale;

        return [Math.round(finalX), Math.round(finalY)];
    }
    transform.projection = projection;
    return transform;
}

function polyPath(polygon: polygon, transform: transform) {
    let path = `M${transform.projection(polygon[0]).join(' ')}`;
    for (const point of polygon) {
        path += ' ' + transform.projection(point).join(' ');
    }
    return path;
}
export function getBoundaries(path: geo) {
    const boundaries = {
        west: Infinity,
        east: -Infinity,
        north: -Infinity,
        south: Infinity
    }
    const coords: polygon = [];
    if (path.type == 'MultiPolygon') {
        for (const polygon of path.coordinates) {
            coords.push(...polygon);
        }
    } else if (path.type == 'Polygon') coords.push(...path.coordinates);
    for (const coordinate of coords) {
        if (boundaries.west > coordinate[0]) boundaries.west = coordinate[0];
        if (boundaries.east < coordinate[0]) boundaries.east = coordinate[0];
        if (boundaries.north < coordinate[1]) boundaries.north = coordinate[1];
        if (boundaries.south > coordinate[1]) boundaries.south = coordinate[1];
    }
    return boundaries;
}
export function createPath(path: geo, canvas: { width: number, height: number }) {
    const boundaries = getBoundaries(path);
    const transform = getProjectionTransform(boundaries, canvas);
    if (path.type == 'Point') {
        return `M${transform.projection(path.coordinates).join(' ')} Z`;
    }
    if (path.type == 'Polygon') return `${polyPath(path.coordinates, transform)} Z`;
    else {
        return (
            path.coordinates
                .map((poly) => {
                    return polyPath(poly, transform);
                })
                .join(' ') + `Z`
        );
    }
}