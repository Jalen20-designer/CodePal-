import { CodePalAPI } from '../shared/types';

declare global {
  interface Window {
    codepal: CodePalAPI;
  }
}
