import * as SecureStore from 'expo-secure-store'

// Fresh secure storage for every test.
beforeEach(async () => {
  await SecureStore.deleteItemAsync('gon.refresh')
})
