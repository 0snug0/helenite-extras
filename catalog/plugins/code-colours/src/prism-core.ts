// Prism's language files read a global `Prism`, so the core is put there while they load.
import Prism from 'prismjs/components/prism-core';
import { scope } from './prism-before';

Prism.manual = true;
scope.Prism = Prism;

export default Prism;
