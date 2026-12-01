import DottedMap from 'dotted-map';
import { getBundle } from '$lib/server/remnawave';
import type { PageServerLoad } from './$types';

const europeMap = new DottedMap({
	height: 60,
	grid: 'vertical',
	region: {
		lat: { min: 35, max: 71 },
		lng: { min: -25, max: 40 },
	},
});

const serverLocations = [
	{ name: 'Iceland', lat: 64.96, lng: -19.02, ping: 47, labelOffset: 0 },
	{ name: 'Norway', lat: 60.47, lng: 8.46, ping: 36, labelOffset: -5 },
	{ name: 'United Kingdom', lat: 54.5, lng: -2.5, ping: 29, labelOffset: 0 },
	{ name: 'Lithuania', lat: 55.16, lng: 23.88, ping: 42, labelOffset: -5 },
	{ name: 'Switzerland', lat: 46.81, lng: 8.22, ping: 34, labelOffset: 7 },
	{ name: 'Austria', lat: 47.51, lng: 14.55, ping: 38, labelOffset: -7 },
].map((server) => {
	const pin = europeMap.addPin({
		lat: server.lat,
		lng: server.lng,
		data: server.name,
		svgOptions: { color: '#8ce646', radius: 0.8 },
	});

	if (!pin) throw new Error(`Could not add server map pin: ${server.name}`);
	return {
		...server,
		point: { x: pin.x, y: pin.y },
	};
});

const serverMap = {
	svg: europeMap
		.getSVG({
			shape: 'circle',
			radius: 0.22,
			color: 'rgba(145, 210, 90, 0.35)',
			backgroundColor: '#18290b',
		}),
	width: europeMap.image.width,
	height: europeMap.image.height,
	servers: serverLocations,
};

export const load: PageServerLoad = async () => ({
	bundle: await getBundle(),
	serverMap,
});
