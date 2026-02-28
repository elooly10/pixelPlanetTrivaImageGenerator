
import { createPath } from "./geo2svg.ts";
import { readAllWDs } from "./getWikiData.ts";
import unidecode from 'unidecode';
import type { feature } from './shp2geo.ts'
import fs, { readFileSync } from "fs";
import { getPixels, testPixels, size } from "./getPixels.ts";
async function load() {
    const geo = JSON.parse(readFileSync('./geo.json', {encoding: 'utf8'})) as feature[];
    const wd = await readAllWDs(geo.map(path => path.wikiID));
    //const wd: any = {};
    console.log(`Received ${geo.length} elements`);
    const document: {
        name: string,
        capital: string,
        path: string
    }[] = [];
    // const randomName = 'Aland' ?? unidecode(geo[Math.floor(Math.random() * geo.length)].name.replace(/\0/g, ''));
    for (const path of geo) {
        const name = unidecode(path.name.replace(/\0/g, ''));
        const svgPath = createPath(path, { width: size, height: size });
        const capital = unidecode(wd[path.wikiID.replace(/\0/g, "")] ?? '');
        const exportPath = getPixels(svgPath, path.stroke);
        document.push(
            {
                name: name,
                capital,
                path: exportPath
            }
        )
        testPixels(exportPath, `./test/${name}.png`);
    }
    fs.writeFileSync('./output.json', JSON.stringify(document));
}
load();