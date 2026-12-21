// Keep the API's ordering and grouping, but transmit only fields used in the grid.
// Most riders share the same placeholder, so store each image URL once per letter.
export function groupDirectory(riders) {
  const groups = {};
  for (const rider of riders) {
    const letter = rider.Last?.[0]?.toUpperCase() || "#";
    (groups[letter] ??= []).push(rider);
  }
  return groups;
}

export function packLetter(rows) {
  const images = new Map();
  const riders = rows.map(({RiderID, FullName, ImageURL}) => {
    if (!images.has(ImageURL)) images.set(ImageURL, images.size);
    return [RiderID, FullName, images.get(ImageURL)];
  });
  return { images: [...images.keys()], riders };
}

export function unpackLetter({images, riders}) {
  return riders.map(([RiderID, FullName, image]) => ({ RiderID, FullName, ImageURL: images[image] }));
}

export function letterFile(letter) {
  return "letter-" + letter.codePointAt(0) + ".json";
}
