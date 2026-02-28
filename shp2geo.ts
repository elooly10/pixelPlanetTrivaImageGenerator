// Simple shp->JSON conversion
import { open as shapefile } from "shapefile";
import { getBoundaries } from "./geo2svg.ts";
import type { geo, point, polygon, multiPolygon } from "./geo2svg.ts";
import { writeFileSync } from "fs";
type shapefileResult = geo & { name: string, properties: any };
export type feature = geo & {
  name: string;
  wikiID: any;
  stroke?: boolean;
} 
function sortAlphabetically(a: any, b: any): number {
  return a > b ? 1 : -1;
}

async function readShapefile(filename: string, nameCol: string) {
  try {
    const source = await shapefile(filename + ".shp", filename + ".dbf", {
      encoding: 'UTF-8'
    });

    // Create an array to store features
    const features: shapefileResult[] = [];

    // Read features until there's no more data
    let result: any = { done: false };
    do {
      result = await source.read();
      if (result.done) break;
      const value: shapefileResult = {
        coordinates: result.value.geometry.coordinates,
        name: result.value.properties[nameCol],
        type: result.value.geometry.type,
        properties: result.value.properties
      };
      features.push(value);
    } while (!result.done);
    console.log(`Features identified for group ${filename}`);
    return features;
  } catch (error) {
    console.error("Error reading shapefile:", error);
    return [];
  }
}

function sideCheck(axis: number, index: number, array: number[][]) {
  if (array[index - 1] && array[index + 1]) {
    let value = array[index][axis];
    return array[index - 1][axis] == value && array[index + 1][axis] == value
  }
  return false
}

function barCheck(index: number, array: number[][]) {
  if (array[index - 1] && array[index + 1]) {
    return !(array[index - 1][0] == array[index + 1][0] && array[index - 1][1] == array[index + 1][1])
  }
  return true
}
function dupeCheck(index: number, array: number[][]) {
  if (array[index - 1]) {
    return !(array[index - 1][0] == array[index][0] && array[index - 1][1] == array[index][1])
  }
  return true
}

function flip(lon: number) {
  // Eastern Lon -> Extreme Western Lon
  if (lon > 0) return lon - 180
  else return lon + 180;
}

function smooth(coords: point | polygon | multiPolygon, type: 'Point' | 'Polygon' | 'MultiPolygon', size: number, flipLon: boolean): point | polygon | multiPolygon {
  if (type == 'Polygon') {
    let items: [number, number][] = coords[0] as polygon;
    return items.map((item) => {
      return [Math.round((flipLon ? flip(item[0]) : item[0]) * size) / size, Math.round(item[1] * size) / size];
    }).filter((v, i, a) => dupeCheck(i, a) && barCheck(i, a) && !(sideCheck(0, i, a) && sideCheck(1, i, a))) as [number, number][];
  } else if (type == 'MultiPolygon') {
    return coords.map((coord) => smooth(coord as [number, number][], 'Polygon', size, flipLon) as [number, number][]).filter((v) => v.length > 2);
  } else {
    return coords as [number, number];
  }
}


export async function getGEO(
  input: string,
  nameCol: string,
  size: number,
  filter: (region: shapefileResult) => boolean = () => true
): Promise<feature[]> {
  const regions = (await readShapefile(input, nameCol)).filter(filter);
  if (!regions.length) {
    console.error("No regions")
    return [];
  }
  console.log(`Loading ${regions.length} regions`);
  
  const content: feature[] = regions.map((region) => {
    const boundaries = getBoundaries({ coordinates: region.coordinates[0] as any, type: region.type as any });
    const structure = {
      name: region.name.replaceAll(/\0/g, ""),
      coordinates: smooth(region.coordinates, region.type, size / (Math.abs(boundaries.east - boundaries.west)), boundaries.west <= -90 || boundaries.east >= 90) as any,
      type: region.type,
      wikiID: region.properties.WIKIDATAID
    };
    return structure;
  });
  content.sort((a, b) => sortAlphabetically(a.name, b.name));
  return content;
}


const result = await getGEO(
  "./input",
  "ADMIN",
  50
);
console.log("Writing")
writeFileSync('./geo.json', JSON.stringify(result))