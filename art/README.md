# Caspian Run • Fleet and harbor

Blender 5.3.1, Cycles, AgX. All distances are in metres. The three 1920 × 1080 images are offline renders. The playable versions use their own shaders, different lights, and moving water.

## Open and edit

- Open **Caspian-Fleet.blend** for the five vehicles and the studio. Use the Outliner to expand GT, Unit, Taxi, Wagon or Sedan. The wheel assemblies have their own local pivots. Select the parent to move the whole car.
- Open **Caspian-Harbor.blend** for the complete scene. The default camera is **01 • Terminal**. Select **02 • Crossing** in the Outliner and press Ctrl + Numpad 0 to switch to the bridge. F12 renders the active camera.
- In the harbor, repeated vehicles, lights, towers and tanks use collection instances. Make an instance real to edit just one copy. The sources are included in the blend. No external texture downloads are needed.
- **CaspianGT.blend** in the assets folder isolates the coupe.

## Regenerate from source

Back up hand edits first. Regeneration reads the Python construction scripts and replaces the selected outputs. Manual edits in a .blend file do not get imported automatically. From the project or archive root, run either command with Blender on PATH.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/quay/build.py -- fleet map
blender -b --factory-startup --python-exit-code 1 --python tools/quay/build.py -- export
```

Set PORT_WIDTH to 1920 and PORT_SAMPLES to 24 for full HD. The included motor pool uses 24 samples and the two harbor views use 22. The export writes the GT, the patrol SUV, street vehicles, wheels, cabin, architecture and instance locations. With the full game repository, run `node Unity/prepare.mjs` to create Unity resources and `node tools/build.mjs` to produce the browser distribution.

## Design references

The vehicles and terminal are original stylized designs. The references informed proportions and functional details. No manufacturer meshes, logos or textures are bundled. The map preserves the game's seven-by-seven road network and four canal crossings. It is a fictional terminal.

- [Nissan Z exterior](https://www.nissanusa.com/vehicles/sports-cars/2026-nissan-z/gallery/exterior.html) for the coupe roofline and short tail
- [Ford Police Interceptor Utility](https://www.ford.com/content/dam/brand_ford/en_us/brand/police/pdf/24_FordPro_Police_guide.pdf#page=14) for the pursuit SUV and emergency equipment
- [Volvo V60](https://www.volvocars.com/static/support-content/pdfs/uk_en-GB_v60_2026_UM_b8dbcf433d50b2639fbfd444d5c2cdef.pdf#page=195) for estate proportions
- [Toyota Corolla Saloon](https://www.toyota.co.uk/new-cars/corolla-saloon.html) for the compact sedan and taxi
- [Port of Baku](https://portofbaku.com/storage/temporary/1761560853416485928.pdf#page=6) for terminal equipment and the cargo yard
