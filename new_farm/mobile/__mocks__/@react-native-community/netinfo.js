// Mock for @react-native-community/netinfo
const NetInfo = {
  fetch: jest.fn(() =>
    Promise.resolve({ isConnected: true, isInternetReachable: true })
  ),
  addEventListener: jest.fn(() => {
    // Returns an unsubscribe function
    const unsub = jest.fn();
    return unsub;
  }),
  useNetInfo: jest.fn(() => ({ isConnected: true, isInternetReachable: true })),
};

export default NetInfo;
