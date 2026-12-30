/** OneKey's feed gives the town or "New York" as the city and no neighborhood, so the name people search for comes from the ZIP code. */
const Z: Record<string, string> = {
  // Queens
  "Glen Oaks": "11004 11005", "Long Island City": "11101 11109", Astoria: "11102 11103 11105 11106", Sunnyside: "11104", Flushing: "11354 11355", "College Point": "11356", Whitestone: "11357",
  Auburndale: "11358", Bayside: "11359 11360 11361", "Little Neck": "11362", Douglaston: "11363", "Oakland Gardens": "11364", "Fresh Meadows": "11365 11366", "Kew Gardens Hills": "11367", Corona: "11368",
  "East Elmhurst": "11369 11370", "Jackson Heights": "11372", Elmhurst: "11373", "Rego Park": "11374", "Forest Hills": "11375", Woodside: "11377", Maspeth: "11378", "Middle Village": "11379", Ridgewood: "11385",
  "Cambria Heights": "11411", "Saint Albans": "11412", "Springfield Gardens": "11413", "Howard Beach": "11414", "Kew Gardens": "11415", "Ozone Park": "11416 11417", "Richmond Hill": "11418", "South Richmond Hill": "11419",
  "South Ozone Park": "11420", Woodhaven: "11421", Rosedale: "11422", Hollis: "11423", Bellerose: "11426", "Queens Village": "11427 11428 11429", Jamaica: "11432 11433 11434 11435 11436",
  "Far Rockaway": "11691", Arverne: "11692", "Rockaway Beach": "11693", "Rockaway Park": "11694", "Breezy Point": "11697",
  // Brooklyn
  "Brooklyn Heights": "11201", "East Flatbush": "11203", Bensonhurst: "11204 11214", "Clinton Hill": "11205", Williamsburg: "11206 11211 11249", "East New York": "11207 11208 11239", "Bay Ridge": "11209", Flatbush: "11210 11226",
  Brownsville: "11212", "Crown Heights": "11213 11225", "Park Slope": "11215", "Bedford-Stuyvesant": "11216 11233", "Boerum Hill": "11217", Kensington: "11218", "Borough Park": "11219", "Sunset Park": "11220 11232", Bushwick: "11221 11237",
  Greenpoint: "11222", Gravesend: "11223", "Coney Island": "11224", "Dyker Heights": "11228", "Sheepshead Bay": "11229 11235", Midwood: "11230", "Carroll Gardens": "11231", "Mill Basin": "11234", Canarsie: "11236", "Prospect Heights": "11238",
  // Bronx
  Concourse: "10451", Highbridge: "10452", "Morris Heights": "10453", "Mott Haven": "10454", Longwood: "10455 10459", Morrisania: "10456", Tremont: "10457", Fordham: "10458", "West Farms": "10460", "Morris Park": "10461", Parkchester: "10462",
  Kingsbridge: "10463", "City Island": "10464", "Throgs Neck": "10465", Wakefield: "10466", Norwood: "10467", "University Heights": "10468", Baychester: "10469", Woodlawn: "10470", Riverdale: "10471", Soundview: "10472 10473", "Hunts Point": "10474", "Co-op City": "10475",
  // Manhattan
  Chelsea: "10001 10011", "Lower East Side": "10002", "East Village": "10003 10009", "Financial District": "10004 10005 10006 10038", Tribeca: "10007 10013", Gramercy: "10010", SoHo: "10012", "West Village": "10014", "Murray Hill": "10016", "Midtown East": "10017 10022",
  "Midtown West": "10018 10019 10036", "Upper East Side": "10021 10028 10065 10075 10128", "Upper West Side": "10023 10024 10025 10069", Harlem: "10026 10027 10030 10037 10039", "East Harlem": "10029 10035", "Hamilton Heights": "10031", "Washington Heights": "10032 10033 10040",
  Inwood: "10034", "Roosevelt Island": "10044", "Battery Park City": "10280 10282",
  // Staten Island
  "St. George": "10301", "Port Richmond": "10302", "Mariners Harbor": "10303", Stapleton: "10304", "South Beach": "10305", "New Dorp": "10306", Tottenville: "10307", "Great Kills": "10308", Rossville: "10309", "West Brighton": "10310", Annadale: "10312", "New Springville": "10314",
  // Nassau
  "Floral Park": "11001", Elmont: "11003", "Franklin Square": "11010", "Great Neck": "11020 11021 11023 11024", Manhasset: "11030", "New Hyde Park": "11040 11042", "Port Washington": "11050", "Inwood, Nassau": "11096", Mineola: "11501", Albertson: "11507", "Atlantic Beach": "11509",
  Baldwin: "11510", "Carle Place": "11514", Cedarhurst: "11516", "East Rockaway": "11518", Freeport: "11520", "Garden City": "11530", "Glen Cove": "11542", "Glen Head": "11545", "Glenwood Landing": "11547", Greenvale: "11548", Hempstead: "11550", "West Hempstead": "11552", Uniondale: "11553",
  "East Meadow": "11554", Hewlett: "11557", "Island Park": "11558", Lawrence: "11559", "Locust Valley": "11560", "Long Beach": "11561", Lynbrook: "11563", Malverne: "11565", Merrick: "11566", "Old Westbury": "11568", "Point Lookout": "11569", "Rockville Centre": "11570", Oceanside: "11572",
  Roosevelt: "11575", Roslyn: "11576", "Roslyn Heights": "11577", "Sea Cliff": "11579", "Valley Stream": "11580 11581", Westbury: "11590", "Williston Park": "11596", Woodmere: "11598", Bayville: "11709", Bellmore: "11710", Bethpage: "11714", "East Norwich": "11732", Farmingdale: "11735", Jericho: "11753",
  Levittown: "11756", Massapequa: "11758", "Massapequa Park": "11762", "Mill Neck": "11765", "Oyster Bay": "11771", Syosset: "11773 11791", Seaford: "11783", Wantagh: "11793", Woodbury: "11797", Hicksville: "11801", Plainview: "11803", "Old Bethpage": "11804",
};
const BY_ZIP = new Map(Object.entries(Z).flatMap(([name, zips]) => zips.split(" ").map((z) => [z, name] as const)));
export const placeFor = (zip: string | null) => (zip ? BY_ZIP.get(zip) ?? null : null);

/** The feed's county labels, for the areas this site covers. */
export const AREAS: Record<string, string> = {
  Queens: "Queens", "Kings (Brooklyn)": "Brooklyn", "Bronx County": "Bronx", "New York (Manhattan)": "Manhattan", "Richmond (Staten Island)": "Staten Island", "Nassau County": "Nassau County",
};
/** How a mailing address names the city. */
export const mailCity = (area: string, place: string | null, feedCity: string | null) =>
  area === "Manhattan" ? "New York" : ["Brooklyn", "Bronx", "Staten Island"].includes(area) ? area : place || feedCity || area;
