const express = require("express");
const router = express.Router();

// If fetch error comes, install node-fetch
const fetch = require("node-fetch");

router.get("/:trainNo", async (req, res) => {
  const trainNo = req.params.trainNo;

  try {
    const response = await fetch(
      `https://${process.env.API_HOST}/api/v1/liveTrainStatus?trainNo=${trainNo}`,
      {
        method: "GET",
        headers: {
          "x-rapidapi-key": process.env.API_KEY,
          "x-rapidapi-host": process.env.API_HOST,
        },
      }
    );

    const data = await response.json();

    const liveData = data.body;

    res.json({
      currentStation: liveData?.current_station_name,
      delay: liveData?.delay || 0,
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({ error: "Live API failed" });
  }
});

module.exports = router;