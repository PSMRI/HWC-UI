#!/usr/bin/env node

/*
* AMRIT – Accessible Medical Records via Integrated Technology
* Integrated EHR (Electronic Health Records) Solution
*
* Copyright (C) "Piramal Swasthya Management and Research Institute"
*
* This file is part of AMRIT.
*
* This program is free software: you can redistribute it and/or modify
* it under the terms of the GNU General Public License as published by
* the Free Software Foundation, either version 3 of the License, or
* (at your option) any later version.
*
* This program is distributed in the hope that it will be useful,
* but WITHOUT ANY WARRANTY; without even the implied warranty of
* MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
* GNU General Public License for more details.
*
* You should have received a copy of the GNU General Public License
* along with this program.  If not, see https://www.gnu.org/licenses/.
*/

const fs = require('fs');
const path = require('path');

const ejs = require('ejs');

const environmentFilesDirectory = path.join(__dirname, '../src/environments');
const targetEnvironmentTemplateFileName = 'environment.ci.ts.template';
const targetEnvironmentFileName = 'environment.ci.ts';

const defaultEnvValues = {
  COMMON_API_BASE: '',
  COMMON_API_OPEN_SYNC: '',
  IDENTITY_API_BASE: '',
  TM_API_BASE: '',
  HELPLINE104_API_BASE: '',
  MMU_API_BASE: '',
  SCHEDULER_API_BASE: '',
  ADMIN_API_BASE: '',
  FHIR_API_BASE: '',
  SERVER_IP: '',
  SWYMED_IP: '',
  HWC_SCHEDULER_UI: '',
  HWC_INVENTORY_UI: '',
  HWC_API_BASE : '',
  HWC_UI_BASE: '',
  ABHA_MODE: '',
  SESSION_STORAGE_ENC_KEY: '',
  SITE_KEY: '',
  CAPTCHA_CHALLENGE_URL: '',
  ENABLE_CAPTCHA: false,
  SITE_ID: '1',
  TRACKER_URL: 'https://matomo.piramalswasthya.org/',
  TRACKING_PLATFORM: 'matomo',
  TRACKING_ENABLED: 'true',
  ENABLE_CHO_REPORT_BUTTON: true,
  DHIS_URL:'',
};

// Only these variables are passed to the template; any other process.env entry is ignored.
const ALLOWED_VARS = defaultEnvValues;

const URL_VARS = Object.keys(ALLOWED_VARS).filter(
  (name) => /(_BASE|_UI|_URL|_SYNC)$/.test(name),
);
const HOST_VARS = Object.keys(ALLOWED_VARS).filter((name) => /_IP$/.test(name));
// ENABLE_CAPTCHA and ENABLE_CHO_REPORT_BUTTON are written unquoted into the template.
const BOOLEAN_VARS = ['ENABLE_CAPTCHA', 'ENABLE_CHO_REPORT_BUTTON', 'TRACKING_ENABLED'];
const INTEGER_VARS = ['SITE_ID'];
const ILLEGAL_CHARACTERS = /['"`<>\\\r\n]/;
const HOST_PATTERN = /^[A-Za-z0-9.-]+(:[0-9]{1,5})?$/;

function buildContext(env) {
  const context = {};
  for (const name of Object.keys(ALLOWED_VARS)) {
    context[name] = env[name] !== undefined ? env[name] : ALLOWED_VARS[name];
  }
  return context;
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

// Returns a list of error messages. Messages name the variable only, never its value.
function validate(context) {
  const errors = [];
  if (String(context.SESSION_STORAGE_ENC_KEY).trim() === '') {
    errors.push('SESSION_STORAGE_ENC_KEY is empty - aborting build');
  }
  for (const name of Object.keys(context)) {
    const value = String(context[name]);
    if (ILLEGAL_CHARACTERS.test(value)) {
      errors.push(`${name}: contains an illegal character`);
      continue;
    }
    if (value === '') {
      continue;
    }
    if (URL_VARS.includes(name) && !isHttpUrl(value)) {
      errors.push(`${name}: not a valid http(s) URL`);
    } else if (HOST_VARS.includes(name) && !HOST_PATTERN.test(value)) {
      errors.push(`${name}: not a valid host name or IP address`);
    } else if (BOOLEAN_VARS.includes(name) && value !== 'true' && value !== 'false') {
      errors.push(`${name}: must be true or false`);
    } else if (INTEGER_VARS.includes(name) && !/^[0-9]+$/.test(value)) {
      errors.push(`${name}: must be a whole number`);
    }
  }
  return errors;
}

function main(env = process.env, outputDirectory = environmentFilesDirectory) {
  const context = buildContext(env);
  const errors = validate(context);
  if (errors.length > 0) {
    errors.forEach((message) => process.stderr.write(`[ci-prebuild] ${message}\n`));
    return 1;
  }

  // Load template file
  const environmentTemplate = fs.readFileSync(
    path.join(environmentFilesDirectory, targetEnvironmentTemplateFileName),
    {encoding: 'utf-8'}
  );

  // Generate output data
  const output = ejs.render(environmentTemplate, context);
  // Write environment file
  fs.writeFileSync(path.join(outputDirectory, targetEnvironmentFileName), output);

  return 0;
}

module.exports = { ALLOWED_VARS, buildContext, validate, main };

if (require.main === module) {
  process.exit(main());
}
