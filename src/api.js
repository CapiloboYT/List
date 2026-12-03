import {createCatalogClient} from './catalog.cjs';
const client=createCatalogClient((...args)=>fetch(...args));
export const browseAnime=client.browse;
export const fetchAiringDay=client.airing;
