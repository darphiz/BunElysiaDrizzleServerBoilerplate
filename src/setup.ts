import { Elysia } from 'elysia';
import { serviceContainer } from './modules/services';

export const services = new Elysia({ name: 'services' }).decorate(serviceContainer);
