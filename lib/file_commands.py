"""The commands for the files of the context: list, add, move and remove them, and the views a page reads.
Files are kept without versions: what is removed is gone."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import shared
from closed import secret
from context_files import ContextFiles
from root import Root, RootError


def shelf_of(root: Root) -> ContextFiles:
    return ContextFiles(shared.files(root))


def _size(size: int) -> str:
    return f"{size} B" if size < 1000 else f"{round(size / 1000)} KB" if size < 1_000_000 else f"{size / 1_000_000:.1f} MB"


def _named(args) -> str:
    """The file, given bare or as --file: a page names a file in a folder only as an option."""
    if not (args.file or args.named):
        raise RootError("Name the file: its path below the files of the context. See: file-list")
    return args.file or args.named


def listed(root: Root, args) -> None:
    shelf = shelf_of(root)
    found = shelf.found(args.text) if args.text else shelf.all()
    for entry in found:
        print(f"{entry['name']}  ({_size(entry['size'])}, {entry['modified'].replace('T', ' ')})")
    print(f"\n{len(found)} file(s) in {shelf.folder}" if found else f"No file{' holds these words' if args.text else ''} in {shelf.folder}")


def added(root: Root, args) -> None:
    if secret(root, Path(args.source)):
        raise RootError(f"{args.source} is kept closed: every agent reads the files of the context")
    name = shelf_of(root).add(Path(args.source).expanduser(), args.folder, args.name or "")
    print(f"File added: {name}")


def moved(root: Root, args) -> None:
    name = shelf_of(root).move(_named(args), args.to, args.name or "")
    print(f"File {_named(args)} is now {name}")


def removed(root: Root, args) -> None:
    shelf_of(root).remove(_named(args))
    print(f"File removed: {_named(args)}. Files keep no versions: it is gone.")


def path(root: Root, args) -> None:
    """Where a file lies, as JSON, for a page that shows it."""
    print(json.dumps({"path": str(shelf_of(root).path(_named(args)))}, ensure_ascii=False))


def folder_added(root: Root, args) -> None:
    print(f"Folder there: {shelf_of(root).add_folder(args.folder)}")


def folder_removed(root: Root, args) -> None:
    lost = shelf_of(root).remove_folder(args.folder)
    print(f"Folder {args.folder} removed with {lost} file(s). Files keep no versions: they are gone.")


GUIDE = {
    "file-list": ("the files of the context, or those whose name holds all the words", 'file-list --text "Mietvertrag"', listed),
    "file-add": ("copy a file into the context; a name that is taken gets a number", 'file-add --from ~/Downloads/Mietvertrag.pdf --folder "Verträge"', added),
    "file-move": ("another folder or another name for a file of the context", 'file-move "Verträge/Mietvertrag.pdf" --to "Archiv"', moved),
    "file-remove": ("remove a file of the context; files keep no versions, it is gone", 'file-remove "Archiv/Mietvertrag.pdf"', removed),
    "file-folder-add": ("a new folder for files of the context, with the folders above it", 'file-folder-add --folder "Verträge/2027"', folder_added),
    "file-folder-remove": ("remove a folder of the files with everything in it; files keep no versions", 'file-folder-remove --folder "Archiv"', folder_removed),
    "file-path": ("where a file of the context lies, as JSON", 'file-path "Verträge/Mietvertrag.pdf"', path),
}


def _file(p: argparse.ArgumentParser) -> None:
    p.add_argument("file", nargs="?", help='the file, by its path below the files of the context: "Contracts/Lease.pdf"')
    p.add_argument("--file", dest="named", help="the same, as an option")


def _list(p: argparse.ArgumentParser) -> None:
    p.add_argument("--text", help="only files whose name holds all of these words")


def _add(p: argparse.ArgumentParser) -> None:
    p.add_argument("--from", dest="source", required=True, help="the file to copy in; it stays where it is")
    p.add_argument("--folder", default="", help='the folder it goes into, made if it is not there: "Contracts"; default the top')
    p.add_argument("--name", help="the name it is kept under; default its own")


def _move(p: argparse.ArgumentParser) -> None:
    _file(p)
    p.add_argument("--to", help='the folder; "" is the top. Left out: it stays in its folder')
    p.add_argument("--name", help="a new name; left out: it keeps its own")


def _folder(p: argparse.ArgumentParser) -> None:
    p.add_argument("--folder", required=True, help='the folder, from the top down: "Contracts/2027"')


OPTIONS = {"file-list": _list, "file-add": _add, "file-move": _move, "file-remove": _file, "file-path": _file,
           "file-folder-add": _folder, "file-folder-remove": _folder}

VIEWS = {"files": lambda root, args: shelf_of(root).listed(args.folder or ""),
         "shelf": lambda root, args: shelf_of(root).tree()}
