// Time manipulation helper for Truffle tests
const time = {
  increase: async function (seconds) {
    await new Promise((resolve, reject) => {
      web3.currentProvider.send({
        jsonrpc: "2.0",
        method: "evm_increaseTime",
        params: [seconds],
        id: new Date().getTime()
      }, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });

    // Mine a new block to apply the time change
    await new Promise((resolve, reject) => {
      web3.currentProvider.send({
        jsonrpc: "2.0",
        method: "evm_mine",
        params: [],
        id: new Date().getTime()
      }, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  },

  increaseTo: async function (timestamp) {
    await new Promise((resolve, reject) => {
      web3.currentProvider.send({
        jsonrpc: "2.0",
        method: "evm_increaseTime",
        params: [timestamp - Math.floor(Date.now() / 1000)],
        id: new Date().getTime()
      }, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });

    // Mine a new block to apply the time change
    await new Promise((resolve, reject) => {
      web3.currentProvider.send({
        jsonrpc: "2.0",
        method: "evm_mine",
        params: [],
        id: new Date().getTime()
      }, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  },

  latest: async function () {
    const block = await web3.eth.getBlock('latest');
    return block.timestamp;
  }
};

module.exports = { time };