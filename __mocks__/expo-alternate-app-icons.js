// Mock de expo-alternate-app-icons (branche logo) : module natif absent sous Jest.
let mockCurrent = null;
module.exports = {
  supportsAlternateIcons: true,
  getAppIconName: jest.fn(() => mockCurrent),
  setAlternateAppIcon: jest.fn(async (name) => {
    mockCurrent = name;
    return name;
  }),
  resetAppIcon: jest.fn(async () => {
    mockCurrent = null;
  }),
};
