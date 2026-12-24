import { before, had, scope } from './prism-before';

if (had) scope.Prism = before;
else delete scope.Prism;
