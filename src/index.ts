require('dotenv').config()

import express from 'express';

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json())
app.use(express.urlencoded({ extended: true}));


app.post('/agent', async (req, res) => {
  try{

  }catch(e){
    console.error('Error: ', e);
  }
})

app.listen(port, () => {
  console.log(`We are running on http://localhost:${port}`);
});
