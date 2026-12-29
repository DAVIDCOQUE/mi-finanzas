import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { registerIcons } from './app/core/icons';

registerIcons();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
