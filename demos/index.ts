import type { RoomModule } from '../packages/room-runtime/types';
export const ROOMS: RoomModule[] = [];
// Only discover private rooms in the local development viewer. Keep their
// modules, reference meshes and photos out of the distributable demo.
if (import.meta.env.DEV) {
  const local = import.meta.glob<RoomModule>('./local/*/index.ts', { import: 'default' });
  for (const [path, load] of Object.entries(local)) {
    const id = path.split('/')[2];
    const label = id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
    ROOMS.unshift({ id, label, build: async () => (await load()).build() });
  }
}
export const roomById = (id:string|null) => ROOMS.find(r=>r.id===id) ?? ROOMS[0];
export type {BuiltRoom, RoomModule} from '../packages/room-runtime/types';
