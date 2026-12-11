import { NativeModules } from 'react-native'

const verifyName = NativeModules.CryptoModule.verifyDeveloperName as (answer: string) => Promise<boolean>

export const verifyDeveloperName = async(input: string) => verifyName(input.trim())
