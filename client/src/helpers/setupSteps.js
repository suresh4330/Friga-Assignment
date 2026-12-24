// Which of the three first-use steps comes next: 1, 2 or 3, or null when all are done.
export function nextSetupStep(services, hasChanges) {
  if (services.length === 0) return 1;
  if (!services.some((service) => service.dependsOn.length > 0)) return 2;
  if (!hasChanges) return 3;
  return null;
}
