// Seeds demo wedding + fictional demo NGOs. Usage: TABLE_NAME=... AWS_REGION=... npm run seed (from backend/)
import { DEMO_NGOS, DEMO_STATE } from "../shared";
import { put } from "../backend/src/lib/aws";
(async () => {
  for (const n of DEMO_NGOS) await put({ pk: `NGO#${n.id}`, sk: "PROFILE", profile: n, gsi1pk: `NGOCITY#${n.city}`, gsi1sk: n.name });
  const { listings, donations, ...state } = DEMO_STATE;
  await put({ pk: `WEDDING#${state.wedding.id}`, sk: "STATE", state, updatedAt: new Date().toISOString() });
  console.log(`Seeded ${DEMO_NGOS.length} demo NGOs and wedding ${state.wedding.id}`);
})();
