// The neighbours of one service: who uses it, what it depends on, and what those depend on.
export function serviceLevels(services, id) {
  const byId = (wanted) => services.find((service) => service.id === wanted);
  const dependenciesOf = (service) => service.dependsOn.map((item) => byId(item.id));

  const home = byId(id);
  const uses = dependenciesOf(home);
  // Dependencies can form a loop, so leave out services that are already on the map.
  const onMap = new Set([home, ...uses]);
  const usesNext = new Set(uses.flatMap(dependenciesOf).filter((service) => !onMap.has(service)));

  return {
    usedBy: services.filter((service) => service.dependsOn.some((item) => item.id === id)),
    home,
    uses,
    usesNext: [...usesNext],
  };
}
