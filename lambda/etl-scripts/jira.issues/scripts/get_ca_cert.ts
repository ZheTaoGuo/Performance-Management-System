import fs from 'fs';
import https from 'https';

https.get('https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem', (r) => {
  const file = fs.createWriteStream('dist/lambda/global-bundle.pem');
  r.pipe(file);
  file.on('finish', function () {
    file.close();
  });
  file.on('error', function () {
    file.close();
  });
});
