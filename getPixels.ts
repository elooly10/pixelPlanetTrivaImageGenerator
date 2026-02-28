import { createCanvas, CanvasRenderingContext2D } from 'canvas'
import { applyPath2DToCanvasRenderingContext, Path2D } from 'path2d';
import { writeFileSync } from 'fs';
export const size = 32;
applyPath2DToCanvasRenderingContext(CanvasRenderingContext2D as any);

export function getPixels(path: string, stroke: boolean | undefined) {
	const canvas = createCanvas(size, size);
	const ctx = canvas.getContext("2d");
	const p = new Path2D(path);
	ctx.fillStyle = "white";
	ctx.strokeStyle = "white";
	ctx.lineWidth = 1;
	ctx.fill(p as any);
	if(stroke) ctx.stroke(p);
	const data = ctx.getImageData(0, 0, size, size).data;
	let assignedString = '';
	for(let i = 0; i < data.length; i += 4) {
		if(data[i] > 128) assignedString += '1'
		else assignedString += '0'
	}
	return assignedString;
}

export function testPixels(path: string, filePath: string) {
	// let size = 4
	// if(true) {
	// 	console.error(filePath);
	// 	for(let i = 0; i < path.length; i+=64) {
	// 		console.log(path.slice(i, i + 64).replaceAll('1', '█').replaceAll('0', ' '))
	// 	}
	// 	return;
	// }
	const m = 10;
	const canvas = createCanvas(size * m, size * m);
	const ctx = canvas.getContext("2d");
	const data = ctx.getImageData(0, 0, size * m, size * m);
	for(let i = 0; i < path.length; i++) {
		const value = parseInt(path[i]) * 255;
		// const value = 255;
		const baseLocation = (i % size) * m + Math.trunc(i / size) * m * m * size;
		for(let y = 0; y < m; y++) {
			const location = baseLocation + (size * m * y)
			for (let id = location * 4; id < (location + m) * 4; id += 4) {
				data.data[id] = value;
				data.data[id + 1] = value;
				data.data[id + 2] = value;
				data.data[id + 3] = 255;
			}
		}
	}
	ctx.putImageData(data, 0, 0);
	writeFileSync(filePath, canvas.toBuffer())
}