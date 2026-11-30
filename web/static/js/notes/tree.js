// The folders and notes of the knowledge base as a tree. folders: paths from the top down ("A", "A/B");
// notes: each with the path of its folder ("" for the top). Nothing here draws.
const node = (path) => ({ path, name: path.split("/").at(-1), folders: [], notes: [], count: 0 });

// How many notes lie in the folder and everywhere below it.
function counted(folder) {
  folder.count = folder.notes.length + folder.folders.reduce((sum, inner) => sum + counted(inner), 0);
  return folder.count;
}

export function tree(folders, notes) {
  const top = node("");
  const known = new Map([["", top]]);
  for (const path of [...folders].sort((a, b) => a.localeCompare(b))) {
    const made = node(path);
    known.set(path.toLowerCase(), made);
    (known.get(path.split("/").slice(0, -1).join("/").toLowerCase()) || top).folders.push(made);
  }
  for (const note of notes) (known.get((note.folder || "").toLowerCase()) || top).notes.push(note);
  counted(top);
  return top;
}
