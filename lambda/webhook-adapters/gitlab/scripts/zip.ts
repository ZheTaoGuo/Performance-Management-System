import AdmZip from 'adm-zip';

const zip = new AdmZip();

zip.addLocalFile('./dist/lambda/global-bundle.pem');
zip.addLocalFile('./dist/lambda/lambda.js');
zip.addLocalFile('./dist/lambda/lambda.js.map');
zip.writeZip('./dist/lambda.zip');

console.log('created ./dist/lambda.zip');
