import AdmZip from 'adm-zip';

const zip = new AdmZip();

const outfile = './dist/lambda.zip';

zip.addLocalFile('./dist/lambda/lambda.js');
zip.addLocalFile('./dist/lambda/lambda.js.map');
zip.writeZip(outfile);

console.log('created', outfile);
